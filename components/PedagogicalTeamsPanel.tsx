import React, { useMemo, useState } from 'react';
import { Classe, Discipline, Matiere, Teacher, TeacherAssignment } from '../types';
import { sortMatieresByDisciplines } from '../utils/dhgHelpers';

interface PedagogicalTeamsPanelProps {
  classes: Classe[];
  disciplines: Discipline[];
  matieres: Matiere[];
  teachers: Teacher[];
  assignments: TeacherAssignment;
}

const PedagogicalTeamsPanel: React.FC<PedagogicalTeamsPanelProps> = ({
  classes,
  disciplines,
  matieres,
  teachers,
  assignments,
}) => {
  const [selectedLevel, setSelectedLevel] = useState('ALL');

  const levels = useMemo(
    () => Array.from(new Set(classes.map((c) => c.level))),
    [classes]
  );

  const visibleClasses = useMemo(
    () =>
      selectedLevel === 'ALL'
        ? classes
        : classes.filter((c) => c.level === selectedLevel),
    [classes, selectedLevel]
  );

  const sortedMatieres = useMemo(
    () => sortMatieresByDisciplines(matieres, disciplines),
    [matieres, disciplines]
  );

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-slate-700">Filtrer par niveau :</label>
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="ALL">Tous les niveaux</option>
            {levels.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs text-slate-500">
          {visibleClasses.length} classe(s) affichée(s)
        </span>
      </div>

      <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pr-1">
        {visibleClasses.map((c) => {
          const entries: {
            matiere: Matiere;
            discipline?: Discipline;
            teacher: Teacher;
            hours: number;
          }[] = [];

          sortedMatieres.forEach((m) => {
            const disc = disciplines.find((d) => d.key === m.disciplineKey);
            const mult = disc?.apSplit ? 2 : 1;
            teachers.forEach((t) => {
              const detail = assignments[t.id]?.[c.id]?.[m.id];
              if (!detail) return;
              const hours =
                (detail.whole || 0) + (detail.split || 0) * 2 + (detail.ap || 0) * mult;
              if (hours > 0) {
                entries.push({ matiere: m, discipline: disc, teacher: t, hours });
              }
            });
          });

          return (
            <div
              key={c.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="font-bold text-slate-800">{c.label}</h3>
                <span className="text-xs font-medium text-slate-500">
                  {entries.length} enseignant(s)
                </span>
              </div>
              <div className="p-3 divide-y divide-slate-100 flex-1">
                {entries.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    Aucun enseignant affecté pour le moment.
                  </p>
                ) : (
                  entries.map((entry, idx) => (
                    <div
                      key={`${entry.matiere.id}_${entry.teacher.id}_${idx}`}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">
                          {entry.teacher.civility} {entry.teacher.lastName}{' '}
                          {entry.teacher.firstName}
                        </div>
                        <div className="text-slate-500">{entry.matiere.label}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                        {entry.hours.toFixed(1)} h
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PedagogicalTeamsPanel;
