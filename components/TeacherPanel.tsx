import React, { useMemo, useState } from 'react';
import { Lock, Unlock, Plus } from 'lucide-react';
import {
  Classe,
  Discipline,
  Matiere,
  Teacher,
  TeacherAssignment,
  TeacherAssignmentDetail,
  VentilationData,
} from '../types';
import { computeProfHours } from './exportUtils';
import {
  isMatiereAllowedForClass,
  sortMatieresByDisciplines,
} from '../utils/dhgHelpers';

interface TeacherPanelProps {
  teachers: Teacher[];
  disciplines: Discipline[];
  matieres: Matiere[];
  classes: Classe[];
  ventilationData: VentilationData;
  assignments: TeacherAssignment;
  onAssign: (
    teacherId: string,
    classId: string,
    matiereId: string,
    type: keyof TeacherAssignmentDetail,
    hours: number
  ) => void;
  onAddTeacher: (newTeacher: Teacher) => void;
  onToggleLock: (key: string, isLocked: boolean) => void;
  isAdmin: boolean;
  isReadOnly: boolean;
  restrictedDisciplineKey?: string;
}

const TeacherPanel: React.FC<TeacherPanelProps> = ({
  teachers,
  disciplines,
  matieres,
  classes,
  ventilationData,
  assignments,
  onAssign,
  onAddTeacher,
  onToggleLock,
  isAdmin,
  isReadOnly,
  restrictedDisciplineKey,
}) => {
  const [selectedDiscKey, setSelectedDiscKey] = useState<string>(
    restrictedDisciplineKey || disciplines[0]?.key || ''
  );
  const [quickLastName, setQuickLastName] = useState('');

  const resolvedSelectedKey = disciplines.some((d) => d.key === selectedDiscKey)
    ? selectedDiscKey
    : disciplines[0]?.key || '';
  const activeDiscKey = restrictedDisciplineKey || resolvedSelectedKey;
  const activeDiscipline = disciplines.find((d) => d.key === activeDiscKey);
  const isLocked = Boolean(activeDiscipline?.isLocked);
  const effectiveReadOnly =
    isReadOnly || (!isAdmin && (isLocked || (restrictedDisciplineKey && restrictedDisciplineKey !== activeDiscKey)));

  const discMatieres = useMemo(
    () =>
      sortMatieresByDisciplines(matieres, disciplines).filter(
        (m) => m.disciplineKey === activeDiscKey
      ),
    [matieres, disciplines, activeDiscKey]
  );

  const discTeachers = useMemo(
    () =>
      teachers
        .filter((t) => t.disciplines.some((td) => td.disciplineKey === activeDiscKey))
        .sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [teachers, activeDiscKey]
  );

  const getTeacherTotalAssigned = (teacherId: string) => {
    const tAssign = assignments[teacherId] || {};
    let total = 0;
    Object.values(tAssign).forEach((cAssign) => {
      Object.entries(cAssign).forEach(([mId, detail]) => {
        const mat = matieres.find((m) => m.id === mId);
        const disc = disciplines.find((d) => d.key === mat?.disciplineKey);
        const mult = disc?.apSplit ? 2 : 1;
        total += (detail.whole || 0) + (detail.split || 0) * 2 + (detail.ap || 0) * mult;
      });
    });
    return total;
  };

  const getClassMatiereAssigned = (classId: string, matiereId: string) => {
    const disc = disciplines.find(
      (d) => d.key === matieres.find((m) => m.id === matiereId)?.disciplineKey
    );
    const mult = disc?.apSplit ? 2 : 1;
    let sum = 0;
    teachers.forEach((t) => {
      const detail = assignments[t.id]?.[classId]?.[matiereId];
      if (detail) {
        sum += (detail.whole || 0) + (detail.split || 0) * 2 + (detail.ap || 0) * mult;
      }
    });
    return sum;
  };

  const handleQuickAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !quickLastName.trim() || !activeDiscKey) return;
    onAddTeacher({
      id: `t_${Date.now()}`,
      civility: 'M.',
      lastName: quickLastName.trim().toUpperCase(),
      firstName: '',
      contractHours: 20,
      disciplines: [{ disciplineKey: activeDiscKey, postHours: 20 }],
    });
    setQuickLastName('');
  };

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium text-slate-700">Discipline :</label>
          <select
            value={activeDiscKey}
            disabled={Boolean(restrictedDisciplineKey)}
            onChange={(e) => setSelectedDiscKey(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white disabled:bg-slate-100"
          >
            {disciplines.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>

          {isLocked && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
              <Lock className="w-3.5 h-3.5" />
              Saisie verrouillée
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && activeDiscipline && (
            <>
              <form onSubmit={handleQuickAddTeacher} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={quickLastName}
                  onChange={(e) => setQuickLastName(e.target.value)}
                  placeholder="Nouvel enseignant (NOM)"
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter</span>
                </button>
              </form>
              <button
                onClick={() => onToggleLock(activeDiscipline.key, !isLocked)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  isLocked
                    ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{isLocked ? 'Déverrouiller' : 'Verrouiller'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        {discTeachers.map((t) => {
          const assigned = getTeacherTotalAssigned(t.id);
          const diff = assigned - t.contractHours;
          return (
            <div
              key={t.id}
              className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  {t.civility} {t.lastName} {t.firstName}
                </div>
                <div className="text-xs text-slate-500">Contrat : {t.contractHours} h</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-blue-700">{assigned.toFixed(1)} h</div>
                <div
                  className={`text-[11px] font-medium ${
                    diff > 0 ? 'text-amber-600' : diff < 0 ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {diff > 0 ? `+${diff.toFixed(1)} HSA` : diff < 0 ? `${diff.toFixed(1)} h` : 'Complet'}
                </div>
              </div>
            </div>
          );
        })}
        {discTeachers.length === 0 && (
          <div className="col-span-full bg-white rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
            Aucun enseignant rattaché à cette discipline.
          </div>
        )}
      </div>

      <div className="flex-1 bg-white rounded-xl border border-slate-200 overflow-auto">
        <table className="min-w-full border-collapse text-xs">
          <thead className="bg-slate-100 sticky top-0 z-20 border-b border-slate-200">
            <tr>
              <th className="sticky left-0 z-30 bg-slate-100 px-3 py-2.5 text-left font-semibold text-slate-700 border-r border-slate-200 min-w-[180px]">
                Classe / Matière
              </th>
              <th className="px-3 py-2.5 text-center font-semibold text-slate-700 border-r border-slate-200 min-w-[110px]">
                DHG / Affecté
              </th>
              {discTeachers.map((t) => (
                <th
                  key={t.id}
                  className="px-2 py-2 text-center font-semibold text-slate-700 border-r border-slate-200 min-w-[130px]"
                >
                  <div>
                    {t.lastName} {t.firstName?.[0] ? `${t.firstName[0]}.` : ''}
                  </div>
                  <div className="text-[10px] font-normal text-slate-500">CE | Grp | AP</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {classes.map((c) =>
              discMatieres.map((m) => {
                if (!isMatiereAllowedForClass(m, c)) return null;

                const needed = computeProfHours(ventilationData[c.id]?.[m.id], activeDiscipline);
                const assigned = getClassMatiereAssigned(c.id, m.id);
                const remaining = needed - assigned;

                return (
                  <tr key={`${c.id}_${m.id}`} className="hover:bg-slate-50">
                    <td className="sticky left-0 z-10 bg-white px-3 py-2 border-r border-slate-200 font-medium text-slate-800">
                      <span className="font-semibold">{c.label}</span>
                      <span className="text-slate-400 mx-1.5">•</span>
                      <span className="text-slate-600">{m.label}</span>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-center">
                      <span className="font-semibold text-slate-800">{needed.toFixed(1)}h</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span
                        className={`font-semibold ${
                          Math.abs(remaining) < 0.01
                            ? 'text-emerald-600'
                            : remaining > 0
                            ? 'text-amber-600'
                            : 'text-red-600'
                        }`}
                      >
                        {assigned.toFixed(1)}h
                      </span>
                    </td>
                    {discTeachers.map((t) => {
                      const detail = assignments[t.id]?.[c.id]?.[m.id] || {
                        whole: 0,
                        split: 0,
                        ap: 0,
                      };
                      return (
                        <td
                          key={t.id}
                          className="px-1.5 py-1.5 border-r border-slate-200 text-center"
                        >
                          <div className="flex items-center justify-center gap-1">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              disabled={effectiveReadOnly}
                              value={detail.whole || ''}
                              placeholder="0"
                              onChange={(e) =>
                                onAssign(
                                  t.id,
                                  c.id,
                                  m.id,
                                  'whole',
                                  parseFloat(e.target.value) || 0
                                )
                              }
                              className="w-10 px-1 py-0.5 text-center border border-slate-300 rounded bg-white disabled:bg-slate-50"
                            />
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              disabled={effectiveReadOnly}
                              value={detail.split || ''}
                              placeholder="0"
                              onChange={(e) =>
                                onAssign(
                                  t.id,
                                  c.id,
                                  m.id,
                                  'split',
                                  parseFloat(e.target.value) || 0
                                )
                              }
                              className="w-10 px-1 py-0.5 text-center border border-slate-300 rounded bg-white disabled:bg-slate-50"
                            />
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              disabled={effectiveReadOnly}
                              value={detail.ap || ''}
                              placeholder="0"
                              onChange={(e) =>
                                onAssign(
                                  t.id,
                                  c.id,
                                  m.id,
                                  'ap',
                                  parseFloat(e.target.value) || 0
                                )
                              }
                              className="w-10 px-1 py-0.5 text-center border border-slate-300 rounded bg-white disabled:bg-slate-50"
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TeacherPanel;
