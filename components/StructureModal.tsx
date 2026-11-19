import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { Classe, Discipline, Matiere } from '../types';

interface StructureModalProps {
  isOpen: boolean;
  onClose: () => void;
  disciplines: Discipline[];
  matieres: Matiere[];
  classes: Classe[];
  onUpdateDiscipline: (key: string, updates: Partial<Discipline>) => void;
  onAddDiscipline: (discipline: Discipline) => void;
  onRemoveDiscipline: (key: string) => void;
  onUpdateMatiere: (id: string, updates: Partial<Matiere>) => void;
  onAddMatiere: (matiere: Matiere) => void;
  onRemoveMatiere: (id: string) => void;
  onAddClass: (newClass: Classe) => void;
  onUpdateClass: (id: string, updates: Partial<Classe>) => void;
  onRemoveClass: (id: string) => void;
}

const StructureModal: React.FC<StructureModalProps> = ({
  isOpen,
  onClose,
  disciplines,
  matieres,
  classes,
  onUpdateDiscipline,
  onAddDiscipline,
  onRemoveDiscipline,
  onUpdateMatiere,
  onAddMatiere,
  onRemoveMatiere,
  onAddClass,
  onUpdateClass,
  onRemoveClass,
}) => {
  const [tab, setTab] = useState<'disciplines' | 'matieres' | 'classes'>('disciplines');

  const [newDiscLabel, setNewDiscLabel] = useState('');
  const [newMatLabel, setNewMatLabel] = useState('');
  const [newMatDisc, setNewMatDisc] = useState(disciplines[0]?.key || '');
  const [newClassLabel, setNewClassLabel] = useState('');
  const [newClassLevel, setNewClassLevel] = useState('6EME');

  if (!isOpen) return null;

  const handleAddDisc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiscLabel.trim()) return;
    const key = newDiscLabel
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_');
    onAddDiscipline({
      key,
      label: newDiscLabel.trim().toUpperCase(),
      color: 'bg-slate-100 border-slate-300',
      apLabel: 'AP',
      apSplit: false,
    });
    setNewDiscLabel('');
  };

  const handleAddMat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatLabel.trim()) return;
    const id = `${newMatLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;
    onAddMatiere({
      id,
      label: newMatLabel.trim().toUpperCase(),
      disciplineKey: newMatDisc || disciplines[0]?.key || '',
    });
    setNewMatLabel('');
  };

  const handleAddCls = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassLabel.trim()) return;
    const id = `${newClassLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;
    onAddClass({
      id,
      label: newClassLabel.trim().toUpperCase(),
      level: newClassLevel.trim().toUpperCase(),
    });
    setNewClassLabel('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-800">Structure de l'établissement</h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded"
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
              {t === 'disciplines' ? 'Disciplines' : t === 'matieres' ? 'Matières' : 'Classes'}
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
                {disciplines.map((d) => (
                  <div
                    key={d.key}
                    className="p-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <input
                      type="text"
                      value={d.label}
                      onChange={(e) => onUpdateDiscipline(d.key, { label: e.target.value })}
                      className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1 min-w-[180px]"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={Boolean(d.apSplit)}
                        onChange={(e) =>
                          onUpdateDiscipline(d.key, { apSplit: e.target.checked })
                        }
                      />
                      AP dédoublé (x2)
                    </label>
                    <input
                      type="text"
                      value={d.pinCode || ''}
                      onChange={(e) => onUpdateDiscipline(d.key, { pinCode: e.target.value })}
                      placeholder="PIN (opt.)"
                      className="px-2 py-1 border border-slate-300 rounded text-xs w-24"
                    />
                    <button
                      onClick={() => onRemoveDiscipline(d.key)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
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
              <form onSubmit={handleAddMat} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newMatLabel}
                  onChange={(e) => setNewMatLabel(e.target.value)}
                  placeholder="Nouvelle matière..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <select
                  value={newMatDisc}
                  onChange={(e) => setNewMatDisc(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {disciplines.map((d) => (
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
              </form>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {matieres.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <input
                      type="text"
                      value={m.label}
                      onChange={(e) => onUpdateMatiere(m.id, { label: e.target.value })}
                      className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1 min-w-[180px]"
                    />
                    <select
                      value={m.disciplineKey}
                      onChange={(e) =>
                        onUpdateMatiere(m.id, { disciplineKey: e.target.value })
                      }
                      className="px-2.5 py-1 border border-slate-300 rounded text-xs bg-white"
                    >
                      {disciplines.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => onRemoveMatiere(m.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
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
                {classes.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <input
                      type="text"
                      value={c.label}
                      onChange={(e) => onUpdateClass(c.id, { label: e.target.value })}
                      className="px-2.5 py-1 border border-slate-300 rounded text-sm font-medium flex-1"
                    />
                    <input
                      type="text"
                      value={c.level}
                      onChange={(e) => onUpdateClass(c.id, { level: e.target.value })}
                      className="px-2.5 py-1 border border-slate-300 rounded text-xs w-28"
                    />
                    <button
                      onClick={() => onRemoveClass(c.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default StructureModal;
