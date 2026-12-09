import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit2, Search, Check, X } from 'lucide-react';
import { Discipline, Teacher, TeacherDisciplineAllocation } from '../types';
import ConfirmModal from './ConfirmModal';

interface TeacherListPanelProps {
  teachers: Teacher[];
  disciplines: Discipline[];
  onAddTeacher: (newTeacher: Teacher) => void;
  onUpdateTeacher: (id: string, updates: Partial<Teacher>) => void;
  onDeleteTeacher: (id: string) => void;
  isReadOnly: boolean;
}

const TeacherListPanel: React.FC<TeacherListPanelProps> = ({
  teachers,
  disciplines,
  onAddTeacher,
  onUpdateTeacher,
  onDeleteTeacher,
  isReadOnly,
}) => {
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeleteTeacher, setPendingDeleteTeacher] = useState<Teacher | null>(null);

  const [newCivility, setNewCivility] = useState('M.');
  const [newLastName, setNewLastName] = useState('');
  const [newFirstName, setNewFirstName] = useState('');
  const [newContractHours, setNewContractHours] = useState(20);
  const [newDisciplineKey, setNewDisciplineKey] = useState(disciplines[0]?.key || '');

  const [editDraft, setEditDraft] = useState<Partial<Teacher>>({});

  const filteredTeachers = useMemo(() => {
    return teachers
      .filter((t) => {
        if (
          disciplineFilter !== 'ALL' &&
          !t.disciplines.some((d) => d.disciplineKey === disciplineFilter)
        ) {
          return false;
        }
        if (search.trim()) {
          const full = `${t.lastName} ${t.firstName}`.toLowerCase();
          if (!full.includes(search.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => a.lastName.localeCompare(b.lastName));
  }, [teachers, disciplineFilter, search]);

  const resolvedNewDisciplineKey = disciplines.some((d) => d.key === newDisciplineKey)
    ? newDisciplineKey
    : disciplines[0]?.key || '';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !newLastName.trim()) return;
    const teacher: Teacher = {
      id: `t_${Date.now()}`,
      civility: newCivility,
      lastName: newLastName.trim().toUpperCase(),
      firstName: newFirstName.trim(),
      contractHours: Number(newContractHours) || 0,
      disciplines: resolvedNewDisciplineKey
        ? [{ disciplineKey: resolvedNewDisciplineKey, postHours: Number(newContractHours) || 0 }]
        : [],
    };
    onAddTeacher(teacher);
    setNewLastName('');
    setNewFirstName('');
  };

  const startEdit = (t: Teacher) => {
    setEditingId(t.id);
    setEditDraft({
      civility: t.civility,
      lastName: t.lastName,
      firstName: t.firstName,
      contractHours: t.contractHours,
      disciplines: t.disciplines.map((d) => ({ ...d })),
    });
  };

  const saveEdit = (id: string) => {
    onUpdateTeacher(id, editDraft);
    setEditingId(null);
    setEditDraft({});
  };

  const updateDraftDiscipline = (idx: number, patch: Partial<TeacherDisciplineAllocation>) => {
    const list = [...(editDraft.disciplines || [])];
    list[idx] = { ...list[idx], ...patch };
    setEditDraft({ ...editDraft, disciplines: list });
  };

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un enseignant..."
              className="pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <select
            value={disciplineFilter}
            onChange={(e) => setDisciplineFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="ALL">Toutes les disciplines</option>
            {disciplines.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="text-sm font-medium text-slate-600">
          {filteredTeachers.length} enseignant(s) •{' '}
          {filteredTeachers.reduce((s, t) => s + (t.contractHours || 0), 0).toFixed(1)} h contrat
        </div>
      </div>

      {!isReadOnly && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end gap-3 shrink-0"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Civilité</label>
            <select
              value={newCivility}
              onChange={(e) => setNewCivility(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="M.">M.</option>
              <option value="Mme">Mme</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nom</label>
            <input
              type="text"
              required
              value={newLastName}
              onChange={(e) => setNewLastName(e.target.value)}
              placeholder="NOM"
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm w-40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Prénom</label>
            <input
              type="text"
              value={newFirstName}
              onChange={(e) => setNewFirstName(e.target.value)}
              placeholder="Prénom"
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm w-36"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Discipline</label>
            <select
              value={resolvedNewDisciplineKey}
              onChange={(e) => setNewDisciplineKey(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {disciplines.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Contrat (h)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={newContractHours}
              onChange={(e) => setNewContractHours(parseFloat(e.target.value) || 0)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm w-24"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter</span>
          </button>
        </form>
      )}

      <div className="flex-1 bg-white rounded-xl border border-slate-200 overflow-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 sticky top-0">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Enseignant</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Disciplines & Postes</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">Contrat (h)</th>
              {!isReadOnly && (
                <th className="px-4 py-3 text-right font-semibold text-slate-700">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredTeachers.map((t) => {
              const isEditing = editingId === t.id;
              return (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium text-slate-800">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <select
                          value={editDraft.civility || 'M.'}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, civility: e.target.value })
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs"
                        >
                          <option value="M.">M.</option>
                          <option value="Mme">Mme</option>
                        </select>
                        <input
                          type="text"
                          value={editDraft.lastName || ''}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, lastName: e.target.value })
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs w-28"
                        />
                        <input
                          type="text"
                          value={editDraft.firstName || ''}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, firstName: e.target.value })
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs w-28"
                        />
                      </div>
                    ) : (
                      <span>
                        {t.civility} {t.lastName} {t.firstName}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {isEditing ? (
                      <div className="space-y-1">
                        {(editDraft.disciplines || []).map((td, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <select
                              value={td.disciplineKey}
                              onChange={(e) =>
                                updateDraftDiscipline(idx, { disciplineKey: e.target.value })
                              }
                              className="px-2 py-1 border border-slate-300 rounded text-xs"
                            >
                              {disciplines.map((d) => (
                                <option key={d.key} value={d.key}>
                                  {d.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              step="0.5"
                              value={td.postHours}
                              onChange={(e) =>
                                updateDraftDiscipline(idx, {
                                  postHours: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="px-2 py-1 border border-slate-300 rounded text-xs w-20"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {t.disciplines.map((td, idx) => {
                          const disc = disciplines.find((d) => d.key === td.disciplineKey);
                          return (
                            <span
                              key={idx}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium ${
                                disc?.color || 'bg-slate-100 border-slate-300'
                              }`}
                            >
                              {disc?.label || td.disciplineKey} ({td.postHours}h)
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-800">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.5"
                        value={editDraft.contractHours ?? 0}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            contractHours: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="px-2 py-1 border border-slate-300 rounded text-xs w-20 text-right"
                      />
                    ) : (
                      `${t.contractHours} h`
                    )}
                  </td>
                  {!isReadOnly && (
                    <td className="px-4 py-2.5 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => saveEdit(t.id)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded"
                            title="Valider"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded"
                            title="Annuler"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => startEdit(t)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                            title="Modifier"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setPendingDeleteTeacher(t)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteTeacher)}
        title="Confirmer la suppression"
        message={
          pendingDeleteTeacher
            ? `Attention : supprimer ${pendingDeleteTeacher.civility} ${pendingDeleteTeacher.lastName} ${pendingDeleteTeacher.firstName} effacera également toutes les heures et répartitions associées. Voulez-vous vraiment continuer ?`
            : ''
        }
        confirmLabel="Supprimer définitivement"
        cancelLabel="Annuler"
        variant="danger"
        onCancel={() => setPendingDeleteTeacher(null)}
        onConfirm={() => {
          if (pendingDeleteTeacher) {
            onDeleteTeacher(pendingDeleteTeacher.id);
          }
          setPendingDeleteTeacher(null);
        }}
      />
    </div>
  );
};

export default TeacherListPanel;
