import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Trash2, Check, ArrowUp, ArrowDown, Palette } from 'lucide-react';
import { Classe, Discipline, Matiere } from '../types';
import {
  DISCIPLINE_COLOR_PALETTE,
  ensureDistinctDisciplineColors,
  getMatiereLevels,
  getUniqueLevels,
  pickNextDistinctDisciplineColor,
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
  const [tab, setTab] = useState<'disciplines' | 'matieres' | 'dotations_bo' | 'classes'>(
    'disciplines'
  );

  const [draftDisciplines, setDraftDisciplines] = useState<Discipline[]>(disciplines);
  const [draftMatieres, setDraftMatieres] = useState<Matiere[]>(matieres);
  const [draftClasses, setDraftClasses] = useState<Classe[]>(classes);

  const [newDiscLabel, setNewDiscLabel] = useState('');
  const [newDiscColor, setNewDiscColor] = useState('');
  const [autoCreateMatiere, setAutoCreateMatiere] = useState(true);
  const [openColorPickerKey, setOpenColorPickerKey] = useState<string | null>(null);

  const [newMatLabel, setNewMatLabel] = useState('');
  const [newMatDisc, setNewMatDisc] = useState(disciplines[0]?.key || '');
  const [newMatLevels, setNewMatLevels] = useState<string[]>([]);
  const [newClassLabel, setNewClassLabel] = useState('');
  const [newClassLevel, setNewClassLevel] = useState('6EME');

  const newMatInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingDelete, setPendingDelete] = useState<PendingDeleteTarget | null>(null);

  const availableLevels = useMemo(() => getUniqueLevels(draftClasses), [draftClasses]);

  const getDefaultNewLevels = (levelsList: string[]): string[] => {
    const standard = levelsList.filter((lvl) => lvl !== 'ATELIER' && lvl !== 'ATELIERS');
    return standard.length > 0 ? standard : levelsList;
  };

  useEffect(() => {
    if (!isOpen) return;
    const initialLevels = getUniqueLevels(classes);
    const coloredDisciplines = ensureDistinctDisciplineColors(
      disciplines.map((d) => ({ ...d }))
    );
    setDraftDisciplines(coloredDisciplines);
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
        coloredDisciplines
      )
    );
    setNewDiscLabel('');
    setNewDiscColor(pickNextDistinctDisciplineColor(coloredDisciplines));
    setAutoCreateMatiere(true);
    setOpenColorPickerKey(null);
    setNewMatLabel('');
    setNewMatDisc(coloredDisciplines[0]?.key || '');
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
    const cleanLabel = newDiscLabel.trim().toUpperCase();
    if (!cleanLabel) return;
    const baseKey = cleanLabel
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    let key = baseKey || `DISC_${Date.now()}`;
    if (draftDisciplines.some((d) => d.key === key)) {
      key = `${key}_${Date.now()}`;
    }

    const chosenColor = newDiscColor || pickNextDistinctDisciplineColor(draftDisciplines);
    const nextDisciplines: Discipline[] = [
      ...draftDisciplines,
      {
        key,
        label: cleanLabel,
        color: chosenColor,
        apLabel: 'AP',
        apSplit: false,
      },
    ];
    setDraftDisciplines(nextDisciplines);

    const hasExistingMatiere = draftMatieres.some((m) => m.disciplineKey === key);
    const shouldCreateMatiere = autoCreateMatiere && !hasExistingMatiere;
    if (shouldCreateMatiere) {
      const matId = `${cleanLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'mat'}_${Date.now()}`;
      setDraftMatieres((prev) =>
        sortMatieresByDisciplines(
          [
            ...prev,
            {
              id: matId,
              label: cleanLabel,
              disciplineKey: key,
              levels: getDefaultNewLevels(availableLevels),
            },
          ],
          nextDisciplines
        )
      );
    }

    setNewDiscLabel('');
    setNewDiscColor(pickNextDistinctDisciplineColor(nextDisciplines));
    setNewMatDisc(key);
    onNotify?.(
      shouldCreateMatiere
        ? 'Discipline et matière associée ajoutées avec succès'
        : 'Discipline ajoutée avec succès',
      'success'
    );
  };

  const handleQuickAddMatiereForDiscipline = (disciplineKey: string) => {
    setNewMatDisc(disciplineKey);
    setTab('matieres');
    window.setTimeout(() => {
      newMatInputRef.current?.focus();
    }, 0);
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
      const remaining = draftDisciplines.filter((d) => d.key !== pendingDelete.key);
      setDraftDisciplines(remaining);
      setDraftMatieres((prev) => prev.filter((m) => m.disciplineKey !== pendingDelete.key));
      if (newMatDisc === pendingDelete.key) {
        setNewMatDisc(remaining[0]?.key || '');
      }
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
    const finalDisciplines = ensureDistinctDisciplineColors(draftDisciplines);
    const finalMatieres = sortMatieresByDisciplines(draftMatieres, finalDisciplines);
    onSaveStructure({
      disciplines: finalDisciplines,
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
              Gérez les disciplines, leurs couleurs, les matières, les dotations B.O. et les classes.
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

        <div className="px-5 pt-3 border-b border-slate-200 flex flex-wrap gap-2 bg-slate-50">
          {(
            [
              { id: 'disciplines', label: `Disciplines (${draftDisciplines.length})` },
              { id: 'matieres', label: `Matières (${sortedDraftMatieres.length})` },
              { id: 'dotations_bo', label: 'Dotations B.O.' },
              { id: 'classes', label: `Classes (${draftClasses.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-blue-600 text-blue-600 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'disciplines' && (
            <>
              <form
                onSubmit={handleAddDisc}
                className="p-3.5 rounded-lg border border-blue-200 bg-blue-50/40 space-y-2.5"
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newDiscLabel}
                    onChange={(e) => setNewDiscLabel(e.target.value)}
                    placeholder="Nouvelle discipline..."
                    className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ajouter</span>
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCreateMatiere}
                    onChange={(e) => setAutoCreateMatiere(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600 rounded"
                  />
                  <span>Créer automatiquement une matière du même nom</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-medium text-slate-600 mr-1 flex items-center gap-1">
                    <Palette className="w-3.5 h-3.5" />
                    Couleur :
                  </span>
                  {DISCIPLINE_COLOR_PALETTE.map((opt) => {
                    const selected = newDiscColor === opt.className;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewDiscColor(opt.className)}
                        title={opt.label}
                        className={`w-5 h-5 rounded-full border-2 transition-transform ${opt.swatchClass} ${
                          selected ? 'ring-2 ring-blue-600 scale-110' : 'hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
              </form>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {draftDisciplines.map((d, idx) => {
                  const linkedMatieresCount = sortedDraftMatieres.filter(
                    (m) => m.disciplineKey === d.key
                  ).length;
                  const isColorPickerOpen = openColorPickerKey === d.key;

                  return (
                    <div key={d.key} className="p-3 space-y-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                          <button
                            type="button"
                            onClick={() =>
                              setOpenColorPickerKey(isColorPickerOpen ? null : d.key)
                            }
                            title="Changer la couleur de cette discipline"
                            className={`w-6 h-6 rounded-md border-2 shrink-0 flex items-center justify-center transition-transform hover:scale-105 ${
                              d.color || 'bg-slate-100 border-slate-300'
                            } ${isColorPickerOpen ? 'ring-2 ring-blue-500' : ''}`}
                          />
                        </div>

                        <input
                          type="text"
                          value={d.label}
                          onChange={(e) => handleUpdateDisc(d.key, { label: e.target.value })}
                          className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1 min-w-[180px]"
                        />

                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${
                            linkedMatieresCount === 0
                              ? 'border-orange-300 bg-orange-50 text-orange-700'
                              : 'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          {linkedMatieresCount} matière{linkedMatieresCount > 1 ? 's' : ''}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleQuickAddMatiereForDiscipline(d.key)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-medium whitespace-nowrap transition-colors"
                          title={`Ajouter une nouvelle matière rattachée à ${d.label}`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>Ajouter matière</span>
                        </button>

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

                      {isColorPickerOpen && (
                        <div className="pl-12 pt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-500 mr-1">
                            Pastilles de couleur :
                          </span>
                          {DISCIPLINE_COLOR_PALETTE.map((opt) => {
                            const active = d.color === opt.className;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  handleUpdateDisc(d.key, { color: opt.className });
                                  setOpenColorPickerKey(null);
                                }}
                                title={opt.label}
                                className={`w-5 h-5 rounded-full border-2 transition-transform ${opt.swatchClass} ${
                                  active ? 'ring-2 ring-blue-600 scale-110' : 'hover:scale-105'
                                }`}
                              />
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

          {tab === 'matieres' && (
            <>
              <form
                onSubmit={handleAddMat}
                className="p-3.5 rounded-lg border border-blue-200 bg-blue-50/50 space-y-3"
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={newMatInputRef}
                    type="text"
                    value={newMatLabel}
                    onChange={(e) => setNewMatLabel(e.target.value)}
                    placeholder="Nouvelle matière (ex: SPE MATHS, LL SIA)..."
                    className="flex-1 min-w-[200px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                  <select
                    value={
                      draftDisciplines.some((d) => d.key === newMatDisc)
                        ? newMatDisc
                        : draftDisciplines[0]?.key || ''
                    }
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

          {tab === 'dotations_bo' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
                Modifiez ici les heures de référence <strong>B.O.</strong> par matière et par niveau. Ces valeurs sont immédiatement utilisées lors du clic sur <strong>Pré-remplir B.O.</strong> dans le tableau principal.
              </div>
              <div className="border border-slate-200 rounded-lg overflow-auto max-h-[55vh]">
                <table className="min-w-full border-collapse text-xs">
                  <thead className="bg-slate-100 sticky top-0 z-20 border-b border-slate-200">
                    <tr>
                      <th className="sticky left-0 z-30 bg-slate-100 px-3 py-2 text-left font-semibold text-slate-700 border-r border-slate-200 min-w-[200px]">
                        Matière / Discipline
                      </th>
                      {availableLevels.map((lvl) => (
                        <th
                          key={lvl}
                          className="px-2 py-2 text-center font-semibold text-slate-700 border-r border-slate-200 min-w-[78px]"
                        >
                          {lvl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {sortedDraftMatieres.map((m) => {
                      const parentDisc = draftDisciplines.find(
                        (d) => d.key === m.disciplineKey
                      );
                      const matLevels = getMatiereLevels(m) ?? availableLevels;
                      return (
                        <tr key={m.id} className="hover:bg-slate-50/70">
                          <td
                            className={`sticky left-0 z-10 px-3 py-2 border-r border-slate-200 font-medium ${
                              parentDisc?.color || 'bg-white'
                            }`}
                          >
                            <div className="font-semibold text-slate-900">{m.label}</div>
                            <div className="text-[10px] text-slate-600">
                              {parentDisc?.label || m.disciplineKey}
                            </div>
                          </td>
                          {availableLevels.map((lvl) => {
                            const allowed = matLevels.includes(lvl);
                            if (!allowed) {
                              return (
                                <td
                                  key={lvl}
                                  className="px-2 py-2 text-center border-r border-slate-200 bg-slate-100/70 text-slate-300 select-none"
                                >
                                  —
                                </td>
                              );
                            }
                            const boVal = m.officialHours?.[lvl];
                            return (
                              <td
                                key={lvl}
                                className="px-1.5 py-1.5 text-center border-r border-slate-200"
                              >
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  placeholder="—"
                                  value={boVal === undefined ? '' : boVal}
                                  onChange={(e) =>
                                    handleUpdateMatOfficialHour(m.id, lvl, e.target.value)
                                  }
                                  className="w-14 px-1 py-1 text-center border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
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
