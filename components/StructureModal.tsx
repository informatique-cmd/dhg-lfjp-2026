import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Check, ArrowUp, ArrowDown } from 'lucide-react';
import { Classe, Discipline, Matiere } from '../types';
import {
  getMatiereLevels,
  getUniqueLevels,
  sortMatieresByDisciplines,
} from '../utils/dhgHelpers';
import ConfirmModal from './ConfirmModal';

interface StructureModalProps {
  isOpen: boolean;
  onClose: () => void;
  disciplines: Discipline[];
  matieres: Matiere[];
  classes: Classe[];
  onSaveStructure: (structure: {
    disciplines: Discipline[];
    matieres: Matiere[];
    classes: Classe[];
  }) => void;
  onNotify?: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

type PendingDeleteTarget =
  | { kind: 'discipline'; key: string; label: string }
  | { kind: 'matiere'; id: string; label: string }
  | { kind: 'classe'; id: string; label: string };

const StructureModal: React.FC<StructureModalProps> = ({
  isOpen,
  onClose,
  disciplines,
  matieres,
  classes,
  onSaveStructure,
  onNotify,
}) => {
  const [tab, setTab] = useState<'disciplines' | 'matieres' | 'classes'>('disciplines');

  const [draftDisciplines, setDraftDisciplines] = useState<Discipline[]>(disciplines);
  const [draftMatieres, setDraftMatieres] = useState<Matiere[]>(matieres);
  const [draftClasses, setDraftClasses] = useState<Classe[]>(classes);

  const [newDiscLabel, setNewDiscLabel] = useState('');
  const [newMatLabel, setNewMatLabel] = useState('');
  const [newMatDisc, setNewMatDisc] = useState(disciplines[0]?.key || '');
  const [newMatLevels, setNewMatLevels] = useState<string[]>([]);
  const [newClassLabel, setNewClassLabel] = useState('');
  const [newClassLevel, setNewClassLevel] = useState('6EME');

  const [pendingDelete, setPendingDelete] = useState<PendingDeleteTarget | null>(null);

  const availableLevels = useMemo(() => getUniqueLevels(draftClasses), [draftClasses]);

  const getDefaultNewLevels = (levelsList: string[]): string[] => {
    const standard = levelsList.filter((lvl) => lvl !== 'ATELIER' && lvl !== 'ATELIERS');
    return standard.length > 0 ? standard : levelsList;
  };

  useEffect(() => {
    if (!isOpen) return;
    const initialLevels = getUniqueLevels(classes);
    setDraftDisciplines(disciplines.map((d) => ({ ...d })));
    setDraftClasses(classes.map((c) => ({ ...c })));
    setDraftMatieres(
      sortMatieresByDisciplines(
        matieres.map((m) => {
          const existingLevels = getMatiereLevels(m);
          return {
            ...m,
            levels: existingLevels ? [...existingLevels] : [...initialLevels],
            officialHours: m.officialHours ? { ...m.officialHours } : undefined,
          };
        }),
        disciplines
      )
    );
    setNewDiscLabel('');
    setNewMatLabel('');
    setNewMatDisc(disciplines[0]?.key || '');
    setNewMatLevels(getDefaultNewLevels(initialLevels));
    setNewClassLabel('');
    setNewClassLevel(initialLevels[0] || '6EME');
    setPendingDelete(null);
  }, [isOpen, disciplines, matieres, classes]);

  const sortedDraftMatieres = useMemo(
    () => sortMatieresByDisciplines(draftMatieres, draftDisciplines),
    [draftMatieres, draftDisciplines]
  );

  if (!isOpen) return null;

  const toggleLevelInList = (current: string[], level: string): string[] => {
    const set = new Set(current);
    if (set.has(level)) {
      set.delete(level);
    } else {
      set.add(level);
    }
    return availableLevels.filter((lvl) => set.has(lvl));
  };

  const handleAddDisc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiscLabel.trim()) return;
    const baseKey = newDiscLabel
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    let key = baseKey || `DISC_${Date.now()}`;
    if (draftDisciplines.some((d) => d.key === key)) {
      key = `${key}_${Date.now()}`;
    }
    setDraftDisciplines((prev) => [
      ...prev,
      {
        key,
        label: newDiscLabel.trim().toUpperCase(),
        color: 'bg-slate-100 border-slate-300',
        apLabel: 'AP',
        apSplit: false,
      },
    ]);
    setNewDiscLabel('');
    onNotify?.('Discipline ajoutée avec succès', 'success');
  };

  const handleUpdateDisc = (key: string, updates: Partial<Discipline>) => {
    setDraftDisciplines((prev) =>
      prev.map((d) => (d.key === key ? { ...d, ...updates } : d))
    );
  };

  const handleMoveDisc = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftDisciplines.length) return;
    setDraftDisciplines((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'discipline') {
      setDraftDisciplines((prev) => prev.filter((d) => d.key !== pendingDelete.key));
      setDraftMatieres((prev) => prev.filter((m) => m.disciplineKey !== pendingDelete.key));
      onNotify?.('Discipline supprimée', 'info');
    } else if (pendingDelete.kind === 'matiere') {
      setDraftMatieres((prev) => prev.filter((m) => m.id !== pendingDelete.id));
      onNotify?.('Matière supprimée', 'info');
    } else if (pendingDelete.kind === 'classe') {
      setDraftClasses((prev) => prev.filter((c) => c.id !== pendingDelete.id));
      onNotify?.('Classe supprimée', 'info');
    }
    setPendingDelete(null);
  };

  const handleAddMat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatLabel.trim()) return;
    const id = `${newMatLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;
    const targetDiscKey = newMatDisc || draftDisciplines[0]?.key || '';
    setDraftMatieres((prev) =>
      sortMatieresByDisciplines(
        [
          ...prev,
          {
            id,
            label: newMatLabel.trim().toUpperCase(),
            disciplineKey: targetDiscKey,
            levels: [...newMatLevels],
          },
        ],
        draftDisciplines
      )
    );
    setNewMatLabel('');
    onNotify?.('Matière ajoutée avec succès', 'success');
  };

  const handleUpdateMat = (id: string, updates: Partial<Matiere>) => {
    setDraftMatieres((prev) =>
      sortMatieresByDisciplines(
        prev.map((m) => (m.id === id ? { ...m, ...updates } : m)),
        draftDisciplines
      )
    );
  };

  const handleUpdateMatOfficialHour = (matiereId: string, level: string, rawValue: string) => {
    setDraftMatieres((prev) =>
      prev.map((m) => {
        if (m.id !== matiereId) return m;
        const nextOfficialHours: Record<string, number> = { ...(m.officialHours || {}) };
        if (rawValue.trim() === '') {
          delete nextOfficialHours[level];
        } else {
          const parsed = Math.max(0, parseFloat(rawValue) || 0);
          nextOfficialHours[level] = parsed;
        }
        return {
          ...m,
          officialHours: nextOfficialHours,
        };
      })
    );
  };

  const handleToggleMatLevel = (matiereId: string, level: string) => {
    setDraftMatieres((prev) =>
      prev.map((m) => {
        if (m.id !== matiereId) return m;
        const current = getMatiereLevels(m) ?? availableLevels;
        return {
          ...m,
          levels: toggleLevelInList(current, level),
        };
      })
    );
  };

  const handleSetMatLevels = (matiereId: string, levels: string[]) => {
    setDraftMatieres((prev) =>
      prev.map((m) => (m.id === matiereId ? { ...m, levels: [...levels] } : m))
    );
  };

  const handleAddCls = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassLabel.trim()) return;
    const id = `${newClassLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;
    const resolvedLevel = (newClassLevel.trim() || '6EME').toUpperCase();
    setDraftClasses((prev) => [
      ...prev,
      {
        id,
        label: newClassLabel.trim().toUpperCase(),
        level: resolvedLevel,
      },
    ]);
    setNewClassLabel('');
    onNotify?.('Classe ajoutée avec succès', 'success');
  };

  const handleUpdateCls = (id: string, updates: Partial<Classe>) => {
    setDraftClasses((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
  };

  const handleSave = () => {
    const finalMatieres = sortMatieresByDisciplines(draftMatieres, draftDisciplines);
    onSaveStructure({
      disciplines: draftDisciplines,
      matieres: finalMatieres,
      classes: draftClasses,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-5xl max-h-[88vh] flex flex-col border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800">Structure de l&apos;établissement</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Gérez les disciplines, les matières, leurs niveaux concernés, les heures B.O. et les classes.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded"
            title="Fermer sans enregistrer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-slate-200 flex gap-2 bg-slate-50">
          {(['disciplines', 'matieres', 'classes'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                tab === t
                  ? 'border-blue-600 text-blue-600 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t === 'disciplines'
                ? `Disciplines (${draftDisciplines.length})`
                : t === 'matieres'
                ? `Matières (${sortedDraftMatieres.length})`
                : `Classes (${draftClasses.length})`}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'disciplines' && (
            <>
              <form onSubmit={handleAddDisc} className="flex gap-2">
                <input
                  type="text"
                  value={newDiscLabel}
                  onChange={(e) => setNewDiscLabel(e.target.value)}
                  placeholder="Nouvelle discipline..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajouter</span>
                </button>
              </form>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {draftDisciplines.map((d, idx) => (
                  <div
                    key={d.key}
                    className="p-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMoveDisc(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded"
                        title="Monter la discipline"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveDisc(idx, 1)}
                        disabled={idx === draftDisciplines.length - 1}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded"
                        title="Descendre la discipline"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={`w-4 h-4 rounded border shrink-0 ${d.color || 'bg-slate-100 border-slate-300'}`}
                      />
                    </div>
                    <input
                      type="text"
                      value={d.label}
                      onChange={(e) => handleUpdateDisc(d.key, { label: e.target.value })}
                      className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1 min-w-[180px]"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={Boolean(d.apSplit)}
                        onChange={(e) =>
                          handleUpdateDisc(d.key, { apSplit: e.target.checked })
                        }
                      />
                      AP dédoublé (x2)
                    </label>
                    <input
                      type="text"
                      value={d.pinCode || ''}
                      onChange={(e) => handleUpdateDisc(d.key, { pinCode: e.target.value })}
                      placeholder="PIN (opt.)"
                      className="px-2 py-1 border border-slate-300 rounded text-xs w-24"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: 'discipline',
                          key: d.key,
                          label: d.label,
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                      title="Supprimer cette discipline"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'matieres' && (
            <>
              <form
                onSubmit={handleAddMat}
                className="p-3.5 rounded-lg border border-blue-200 bg-blue-50/50 space-y-3"
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newMatLabel}
                    onChange={(e) => setNewMatLabel(e.target.value)}
                    placeholder="Nouvelle matière (ex: SPE MATHS, LL SIA)..."
                    className="flex-1 min-w-[200px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                  <select
                    value={newMatDisc}
                    onChange={(e) => setNewMatDisc(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {draftDisciplines.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ajouter</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-slate-700">Niveaux concernés :</span>
                  {availableLevels.map((lvl) => {
                    const active = newMatLevels.includes(lvl);
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setNewMatLevels((prev) => toggleLevelInList(prev, lvl))}
                        className={`px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setNewMatLevels([...availableLevels])}
                    className="ml-1 text-[11px] text-blue-700 hover:underline"
                  >
                    Tout
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMatLevels([])}
                    className="text-[11px] text-slate-500 hover:underline"
                  >
                    Aucun
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {sortedDraftMatieres.map((m) => {
                  const parentDisc = draftDisciplines.find((d) => d.key === m.disciplineKey);
                  const matLevels = getMatiereLevels(m) ?? availableLevels;
                  return (
                    <div key={m.id} className="p-3 space-y-2.5 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                          <span
                            className={`w-3.5 h-7 rounded border shrink-0 ${
                              parentDisc?.color || 'bg-slate-100 border-slate-300'
                            }`}
                            title={parentDisc?.label || m.disciplineKey}
                          />
                          <input
                            type="text"
                            value={m.label}
                            onChange={(e) => handleUpdateMat(m.id, { label: e.target.value })}
                            className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1"
                          />
                        </div>
                        <select
                          value={m.disciplineKey}
                          onChange={(e) =>
                            handleUpdateMat(m.id, { disciplineKey: e.target.value })
                          }
                          className="px-2.5 py-1 border border-slate-300 rounded text-xs bg-white"
                        >
                          {draftDisciplines.map((d) => (
                            <option key={d.key} value={d.key}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'matiere',
                              id: m.id,
                              label: m.label,
                            })
                          }
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          title="Supprimer cette matière"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pl-5 text-xs">
                        <span className="text-[11px] font-medium text-slate-500 mr-1">
                          Niveaux ({matLevels.length}/{availableLevels.length}) :
                        </span>
                        {availableLevels.map((lvl) => {
                          const checked = matLevels.includes(lvl);
                          return (
                            <label
                              key={lvl}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer select-none transition-colors ${
                                checked
                                  ? 'bg-blue-50 border-blue-400 text-blue-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-600'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleMatLevel(m.id, lvl)}
                                className="w-3 h-3 accent-blue-600"
                              />
                              <span>{lvl}</span>
                            </label>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => handleSetMatLevels(m.id, availableLevels)}
                          className="ml-1 text-[11px] text-blue-600 hover:underline"
                        >
                          Tout
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetMatLevels(m.id, [])}
                          className="text-[11px] text-slate-500 hover:underline"
                        >
                          Aucun
                        </button>
                      </div>

                      {matLevels.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pl-5 text-xs">
                          <span className="text-[11px] font-medium text-slate-500">
                            Heures B.O. :
                          </span>
                          {matLevels.map((lvl) => {
                            const boVal = m.officialHours?.[lvl];
                            return (
                              <label
                                key={lvl}
                                className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5"
                              >
                                <span className="text-[10px] font-semibold text-slate-600">
                                  {lvl}
                                </span>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  placeholder="—"
                                  value={boVal === undefined ? '' : boVal}
                                  onChange={(e) =>
                                    handleUpdateMatOfficialHour(m.id, lvl, e.target.value)
                                  }
                                  className="w-12 px-1 py-0.5 text-[11px] text-center border border-slate-300 rounded bg-white"
                                />
                                <span className="text-[10px] text-slate-400">h</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'classes' && (
            <>
              <form onSubmit={handleAddCls} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newClassLabel}
                  onChange={(e) => setNewClassLabel(e.target.value)}
                  placeholder="Libellé (ex: 6EME 3)"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={newClassLevel}
                  onChange={(e) => setNewClassLevel(e.target.value)}
                  placeholder="Niveau (ex: 6EME)"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-36"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajouter</span>
                </button>
              </form>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {draftClasses.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <input
                      type="text"
                      value={c.label}
                      onChange={(e) => handleUpdateCls(c.id, { label: e.target.value })}
                      className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1"
                    />
                    <input
                      type="text"
                      value={c.level}
                      onChange={(e) =>
                        handleUpdateCls(c.id, { level: e.target.value.toUpperCase() })
                      }
                      className="px-2.5 py-1 border border-slate-300 rounded text-xs w-28"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: 'classe',
                          id: c.id,
                          label: c.label,
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                      title="Supprimer cette classe"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            Les changements sont appliqués au tableau après validation, puis publiables en ligne via{' '}
            <span className="font-semibold text-emerald-700">Enregistrer &amp; Publier</span>.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-medium transition-colors"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>Enregistrer la structure</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title="Confirmer la suppression"
        message={
          pendingDelete
            ? `Attention : supprimer ${pendingDelete.label} effacera également toutes les heures et répartitions associées. Voulez-vous vraiment continuer ?`
            : ''
        }
        confirmLabel="Supprimer définitivement"
        cancelLabel="Annuler"
        variant="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

export default StructureModal;
