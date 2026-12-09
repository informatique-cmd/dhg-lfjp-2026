import {
  Classe,
  Discipline,
  Matiere,
  Teacher,
  TeacherAssignment,
  TrmdRemarks,
  VentilationAllocation,
  VentilationData,
} from '../types';
import {
  isMatiereAllowedForClass,
  sortMatieresByDisciplines,
} from '../utils/dhgHelpers';

export const computeProfHours = (
  alloc: VentilationAllocation | undefined,
  discipline?: Discipline
): number => {
  if (!alloc) return 0;
  if (typeof alloc.manualProf === 'number') return alloc.manualProf;
  const whole = alloc.whole || 0;
  const split = alloc.split || 0;
  const ap = alloc.ap || 0;
  const apMultiplier = discipline?.apSplit ? 2 : 1;
  return whole + split * 2 + ap * apMultiplier;
};

const downloadCsv = (filename: string, rows: (string | number)[][]) => {
  const csvContent =
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((cell) => {
            const str = String(cell ?? '');
            return `"${str.replace(/"/g, '""')}"`;
          })
          .join(';')
      )
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportVentilation = (
  classes: Classe[],
  matieres: Matiere[],
  disciplines: Discipline[],
  ventilationData: VentilationData
) => {
  const header = ['Discipline', 'Matière', ...classes.map((c) => c.label), 'Total Prof (h)'];
  const rows: (string | number)[][] = [header];
  const sortedMatieres = sortMatieresByDisciplines(matieres, disciplines);

  sortedMatieres.forEach((m) => {
    const disc = disciplines.find((d) => d.key === m.disciplineKey);
    let total = 0;
    const classVals = classes.map((c) => {
      if (!isMatiereAllowedForClass(m, c)) return '—';
      const hours = computeProfHours(ventilationData[c.id]?.[m.id], disc);
      total += hours;
      return hours;
    });
    rows.push([disc?.label || m.disciplineKey, m.label, ...classVals, total]);
  });

  downloadCsv('dhg_ventilation_2026.csv', rows);
};

export const exportTrmd = (
  disciplines: Discipline[],
  matieres: Matiere[],
  classes: Classe[],
  ventilationData: VentilationData,
  teachers: Teacher[],
  trmdRemarks: TrmdRemarks
) => {
  const rows: (string | number)[][] = [
    ['Discipline', 'Besoins (h)', 'Postes / Moyens (h)', 'Solde (h)', 'Remarques'],
  ];

  disciplines.forEach((d) => {
    const discMatieres = matieres.filter((m) => m.disciplineKey === d.key);
    let needs = 0;
    classes.forEach((c) => {
      discMatieres.forEach((m) => {
        needs += computeProfHours(ventilationData[c.id]?.[m.id], d);
      });
    });

    const postes = teachers.reduce((sum, t) => {
      const alloc = t.disciplines.find((td) => td.disciplineKey === d.key);
      return sum + (alloc?.postHours || 0);
    }, 0);

    const balance = postes - needs;
    rows.push([d.label, needs, postes, balance, trmdRemarks[d.key] || '']);
  });

  downloadCsv('dhg_trmd_2026.csv', rows);
};

export const exportTeachers = (teachers: Teacher[], disciplines: Discipline[]) => {
  const rows: (string | number)[][] = [
    ['Civilité', 'Nom', 'Prénom', 'Contrat (h)', 'Disciplines & Postes'],
  ];

  teachers.forEach((t) => {
    const discText = t.disciplines
      .map((td) => {
        const label = disciplines.find((d) => d.key === td.disciplineKey)?.label || td.disciplineKey;
        return `${label} (${td.postHours}h)`;
      })
      .join(' | ');
    rows.push([t.civility, t.lastName, t.firstName, t.contractHours, discText]);
  });

  downloadCsv('dhg_enseignants_2026.csv', rows);
};

export const exportAssignments = (
  teachers: Teacher[],
  assignments: TeacherAssignment,
  classes: Classe[],
  matieres: Matiere[],
  disciplines: Discipline[]
) => {
  const rows: (string | number)[][] = [
    ['Enseignant', 'Classe', 'Discipline', 'Matière', 'Classe entière (h)', 'Dédoublé (h)', 'AP (h)', 'Total Prof (h)'],
  ];

  const sortedMatieres = sortMatieresByDisciplines(matieres, disciplines);

  teachers.forEach((t) => {
    const tAssign = assignments[t.id] || {};
    classes.forEach((c) => {
      const cAssign = tAssign[c.id] || {};
      sortedMatieres.forEach((m) => {
        const detail = cAssign[m.id];
        if (!detail) return;
        const disc = disciplines.find((d) => d.key === m.disciplineKey);
        const total =
          (detail.whole || 0) +
          (detail.split || 0) * 2 +
          (detail.ap || 0) * (disc?.apSplit ? 2 : 1);
        if (total > 0) {
          rows.push([
            `${t.civility} ${t.lastName} ${t.firstName}`,
            c.label,
            disc?.label || m.disciplineKey,
            m.label,
            detail.whole || 0,
            detail.split || 0,
            detail.ap || 0,
            total,
          ]);
        }
      });
    });
  });

  downloadCsv('dhg_repartition_services_2026.csv', rows);
};

export const exportTeams = (
  classes: Classe[],
  matieres: Matiere[],
  disciplines: Discipline[],
  teachers: Teacher[],
  assignments: TeacherAssignment
) => {
  const rows: (string | number)[][] = [
    ['Classe', 'Discipline', 'Matière', 'Enseignant', 'Heures Prof (h)'],
  ];
  const sortedMatieres = sortMatieresByDisciplines(matieres, disciplines);

  classes.forEach((c) => {
    sortedMatieres.forEach((m) => {
      const disc = disciplines.find((d) => d.key === m.disciplineKey);
      teachers.forEach((t) => {
        const detail = assignments[t.id]?.[c.id]?.[m.id];
        if (!detail) return;
        const total =
          (detail.whole || 0) +
          (detail.split || 0) * 2 +
          (detail.ap || 0) * (disc?.apSplit ? 2 : 1);
        if (total > 0) {
          rows.push([
            c.label,
            disc?.label || m.disciplineKey,
            m.label,
            `${t.civility} ${t.lastName} ${t.firstName}`,
            total,
          ]);
        }
      });
    });
  });

  downloadCsv('dhg_equipes_pedagogiques_2026.csv', rows);
};
