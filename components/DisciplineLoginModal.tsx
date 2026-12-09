import React, { useState } from 'react';
import { X, KeyRound, AlertCircle } from 'lucide-react';
import { Discipline } from '../types';
import { loginAnonymous } from '../firebase';

interface DisciplineLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  disciplines: Discipline[];
  onLogin: (discipline: Discipline) => void;
}

const DisciplineLoginModal: React.FC<DisciplineLoginModalProps> = ({
  isOpen,
  onClose,
  disciplines,
  onLogin,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(disciplines[0]?.key || '');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const selectedDiscipline = disciplines.find((d) => d.key === selectedKey) || disciplines[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDiscipline) return;
    setError(null);

    if (selectedDiscipline.pinCode && selectedDiscipline.pinCode !== pin.trim()) {
      setError('Code PIN incorrect pour cette discipline.');
      return;
    }

    setLoading(true);
    try {
      await loginAnonymous();
      onLogin(selectedDiscipline);
      setPin('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Impossible d’ouvrir la session discipline.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-800 font-semibold">
            <KeyRound className="w-4 h-4 text-amber-600" />
            <span>Accès Équipe Disciplinaire</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Discipline
            </label>
            <select
              value={selectedDiscipline?.key || ''}
              onChange={(e) => {
                setSelectedKey(e.target.value);
                setError(null);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {disciplines.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          {selectedDiscipline?.pinCode && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Code PIN de la discipline
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Saisir le code PIN"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !selectedDiscipline}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {loading ? 'Ouverture...' : 'Accéder à ma discipline'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default DisciplineLoginModal;
