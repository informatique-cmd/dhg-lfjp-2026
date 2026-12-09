import React, { useMemo, useState } from 'react';
import { Settings, Search, Layers, RotateCcw, AlertTriangle } from 'lucide-react';
import {
  Classe,
  Discipline,
  Matiere,
  VentilationAllocation,
  VentilationData,
} from '../types';
import { computeProfHours } from './exportUtils';
import {
  isMatiereAllowedForClass,
  sortMatieresByDisciplines,
} from '../utils/dhgHelpers';

interface VentilationPanelProps {
  classes: Classe[];
  disciplines: Discipline[];
  matieres: Matiere[];
  data: VentilationData;
  onUpdate: (
    classId: string,
    matiereId: string,
    field: keyof VentilationAllocation,
    hours: number | undefined
  ) => void;
  onBulkUpdate: (
    updates: { classId: string; matiereId: string; values: VentilationAllocation }[]
  ) => void;
  onOpenStructure: () => void;
  isReadOnly: boolean;
}

const VentilationPanel: React.FC<VentilationPanelProps> = ({
  classes,
  disciplines,
  matieres,
  data,
  onUpdate,
  onBulkUpdate,
  onOpenStructure,
  isReadOnly,
}) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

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

  const visibleMatieres = useMemo(() => {
    return sortedMatieres.filter((m) => {
      if (selectedDiscipline !== 'ALL' && m.disciplineKey !== selectedDiscipline) {
        return false;
      }
      if (
        searchTerm.trim() &&
        !m.label.toLowerCase().includes(searchTerm.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [sortedMatieres, selectedDiscipline, searchTerm]);

  const classTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    classes.forEach((c) => {
      let sum = 0;
      sortedMatieres.forEach((m) => {
        if (!isMatiereAllowedForClass(m, c)) return;
        const disc = disciplines.find((d) => d.key === m.disciplineKey);
        sum += computeProfHours(data[c.id]?.[m.id], disc);
      });
      totals[c.id] = sum;
    });
    return totals;
  }, [classes, sortedMatieres, disciplines, data]);

  const grandTotal = useMemo(
    () => Object.values(classTotals).reduce((a, b) => a + b, 0),
    [classTotals]
  );

  const handleApplyOfficialHours = () => {
    if (isReadOnly) return;
    const updates: { classId: string; matiereId: string; values: VentilationAllocation }[] = [];
    classes.forEach((c) => {
      sortedMatieres.forEach((m) => {
        if (!isMatiereAllowedForClass(m, c)) return;
        const official = m.officialHours?.[c.level];
        if (typeof official === 'number' && official > 0) {
          const existing = data[c.id]?.[m.id];
          if (!existing || (existing.whole === 0 && existing.split === 0 && existing.ap === 0)) {
            updates.push({
              classId: c.id,
              matiereId: m.id,
              values: { whole: official, split: 0, ap: 0 },
            });
          }
        }
      });
    });
    if (updates.length > 0) {
      onBulkUpdate(updates);
    }
  };

  const handleNumberChange = (
    classId: string,
    matiereId: string,
    field: keyof VentilationAllocation,
    raw: string
  ) => {
    if (isReadOnly) return;
    const parsed = raw === '' ? 0 : Math.max(0, parseFloat(raw) || 0);
    onUpdate(classId, matiereId, field, parsed);
  };

  const handleConfirmReset = () => {
    if (isReadOnly) return;
    const updates: { classId: string; matiereId: string; values: VentilationAllocation }[] = [];
    const seen = new Set<string>();

    Object.keys(data).forEach((classId) => {
      const classData = data[classId];
      if (!classData) return;
      Object.keys(classData).forEach((matiereId) => {
        const key = `${classId}::${matiereId}`;
        seen.add(key);
        const existing = classData[matiereId];
        if (
          existing &&
          (existing.whole !== 0 ||
            existing.split !== 0 ||
            existing.ap !== 0 ||
            typeof existing.manualProf === 'number')
        ) {
          updates.push({
            classId,
            matiereId,
            values: { whole: 0, split: 0, ap: 0 },
          });
        }
      });
    });

    classes.forEach((c) => {
      sortedMatieres.forEach((m) => {
        const key = `${c.id}::${m.id}`;
        if (seen.has(key)) return;
        const existing = data[c.id]?.[m.id];
        if (existing) {
          updates.push({
            classId: c.id,
            matiereId: m.id,
            values: { whole: 0, split: 0, ap: 0 },
          });
        }
      });
    });

    if (updates.length > 0) {
      onBulkUpdate(updates);
    }
    setIsResetModalOpen(false);
  };

  return (
    <div className="h-full flex flex-col gap-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher une matière..."
              className="pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={selectedDiscipline}
            onChange={(e) => setSelectedDiscipline(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="ALL">Toutes les disciplines</option>
            {disciplines.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>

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

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
            Total DHG : {grandTotal.toFixed(1)} h
          </div>

          {!isReadOnly && (
            <>
              <button
                onClick={handleApplyOfficialHours}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
                title="Pré-remplir les cellules vides avec les heures officielles B.O."
              >
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Pré-remplir B.O.</span>
              </button>
              <button
                onClick={() => setIsResetModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-sm font-medium transition-colors"
                title="Remettre à zéro toutes les heures saisies dans le tableau DHG"
              >
                <RotateCcw className="w-4 h-4 text-red-600" />
                <span>Réinitialiser</span>
              </button>
              <button
                onClick={onOpenStructure}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium"
              >
                <Settings className="w-4 h-4" />
                <span>Structure</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl border border-slate-200 overflow-auto">
        <table className="min-w-full border-collapse text-xs">
          <thead className="bg-slate-100 sticky top-0 z-20 border-b border-slate-200">
            <tr>
              <th className="sticky left-0 z-30 bg-slate-100 px-3 py-2.5 text-left font-semibold text-slate-700 border-r border-slate-200 min-w-[210px]">
                Matière / Discipline
              </th>
              {visibleClasses.map((c) => (
                <th
                  key={c.id}
                  className="px-2 py-2 text-center font-semibold text-slate-700 border-r border-slate-200 min-w-[130px]"
                >
                  <div>{c.label}</div>
                  <div className="text-[10px] font-normal text-slate-500">
                    CE | Grp | AP • Prof
                  </div>
                </th>
              ))}
              <th className="px-3 py-2.5 text-right font-semibold text-slate-800 min-w-[90px] bg-slate-200/70">
                Total Prof
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleMatieres.map((m) => {
              const disc = disciplines.find((d) => d.key === m.disciplineKey);
              let rowTotal = 0;
              visibleClasses.forEach((c) => {
                if (!isMatiereAllowedForClass(m, c)) return;
                rowTotal += computeProfHours(data[c.id]?.[m.id], disc);
              });

              return (
                <tr key={m.id} className="hover:bg-slate-50/80">
                  <td
                    className={`sticky left-0 z-10 px-3 py-2 border-r border-slate-200 font-medium ${
                      disc?.color || 'bg-white'
                    }`}
                  >
                    <div className="text-slate-900 font-semibold">{m.label}</div>
                    <div className="text-[10px] text-slate-600">
                      {disc?.label || m.disciplineKey}
                    </div>
                  </td>
                  {visibleClasses.map((c) => {
                    const allowed = isMatiereAllowedForClass(m, c);
                    if (!allowed) {
                      return (
                        <td
                          key={c.id}
                          className="px-2 py-2 border-r border-slate-200 bg-slate-100/70 text-center text-slate-300 select-none"
                          title="Niveau non concerné pour cette matière"
                        >
                          —
                        </td>
                      );
                    }

                    const alloc = data[c.id]?.[m.id] || { whole: 0, split: 0, ap: 0 };
                    const profHours = computeProfHours(alloc, disc);
                    const official = m.officialHours?.[c.level];

                    return (
                      <td
                        key={c.id}
                        className="px-1.5 py-1.5 border-r border-slate-200 align-top"
                      >
                        <div className="flex items-center gap-1 justify-center">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            disabled={isReadOnly}
                            value={alloc.whole || ''}
                            placeholder="0"
                            title="Classe entière (CE)"
                            onChange={(e) =>
                              handleNumberChange(c.id, m.id, 'whole', e.target.value)
                            }
                            className="w-10 px-1 py-0.5 text-center border border-slate-300 rounded bg-white disabled:bg-slate-50"
                          />
                          {m.hasSplit !== false && (
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              disabled={isReadOnly}
                              value={alloc.split || ''}
                              placeholder="0"
                              title="Heures dédoublées (x2 prof)"
                              onChange={(e) =>
                                handleNumberChange(c.id, m.id, 'split', e.target.value)
                              }
                              className="w-10 px-1 py-0.5 text-center border border-slate-300 rounded bg-white disabled:bg-slate-50"
                            />
                          )}
                          {m.hasAp !== false && (
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              disabled={isReadOnly}
                              value={alloc.ap || ''}
                              placeholder="0"
                              title={disc?.apLabel || 'AP'}
                              onChange={(e) =>
                                handleNumberChange(c.id, m.id, 'ap', e.target.value)
                              }
                              className="w-10 px-1 py-0.5 text-center border border-slate-300 rounded bg-white disabled:bg-slate-50"
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between mt-1 px-0.5 text-[10px]">
                          <span className="text-slate-400">
                            {official !== undefined ? `BO: ${official}h` : ''}
                          </span>
                          <span
                            className={`font-semibold ${
                              profHours > 0 ? 'text-blue-700' : 'text-slate-400'
                            }`}
                          >
                            {profHours}h
                          </span>
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-bold text-slate-800 bg-slate-50">
                    {rowTotal.toFixed(1)} h
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-slate-100 border-t-2 border-slate-300 sticky bottom-0 z-20">
            <tr>
              <td className="sticky left-0 z-30 bg-slate-100 px-3 py-2.5 font-bold text-slate-800 border-r border-slate-200">
                Total par classe (h prof)
              </td>
              {visibleClasses.map((c) => (
                <td
                  key={c.id}
                  className="px-2 py-2.5 text-center font-bold text-slate-800 border-r border-slate-200"
                >
                  {(classTotals[c.id] || 0).toFixed(1)} h
                </td>
              ))}
              <td className="px-3 py-2.5 text-right font-bold text-blue-700 bg-blue-50">
                {grandTotal.toFixed(1)} h
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {isResetModalOpen && !isReadOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2.5 text-slate-800 font-semibold">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <span>Confirmer la réinitialisation</span>
            </div>
            <div className="p-5 text-sm text-slate-600">
              Êtes-vous sûr de vouloir remettre à zéro toutes les heures saisies dans le tableau DHG ? Cette action effacera les heures CE, Grp et AP.
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
              >
                Confirmer la réinitialisation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VentilationPanel;
