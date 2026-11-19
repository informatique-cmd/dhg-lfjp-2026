import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  Classe,
  Discipline,
  Matiere,
  Teacher,
  TrmdRemarks,
  VentilationData,
} from '../types';
import { computeProfHours } from './exportUtils';

interface TrmdPanelProps {
  disciplines: Discipline[];
  matieres: Matiere[];
  ventilationData: VentilationData;
  teachers: Teacher[];
  classes: Classe[];
  remarks: TrmdRemarks;
  onUpdateRemark: (disciplineKey: string, remark: string) => void;
  isReadOnly: boolean;
}

const TrmdPanel: React.FC<TrmdPanelProps> = ({
  disciplines,
  matieres,
  ventilationData,
  teachers,
  classes,
  remarks,
  onUpdateRemark,
  isReadOnly,
}) => {
  const rows = useMemo(() => {
    return disciplines.map((d) => {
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
      return {
        discipline: d,
        shortLabel: d.label.length > 14 ? `${d.label.slice(0, 12)}…` : d.label,
        needs: Number(needs.toFixed(1)),
        postes: Number(postes.toFixed(1)),
        balance: Number(balance.toFixed(1)),
      };
    });
  }, [disciplines, matieres, classes, ventilationData, teachers]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        needs: acc.needs + r.needs,
        postes: acc.postes + r.postes,
        balance: acc.balance + r.balance,
      }),
      { needs: 0, postes: 0, balance: 0 }
    );
  }, [rows]);

  return (
    <div className="h-full overflow-y-auto space-y-6 pr-1">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Besoins totaux (DHG)</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {totals.needs.toFixed(1)} h
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Moyens / Postes enseignants</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {totals.postes.toFixed(1)} h
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Solde global (Postes - Besoins)</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              totals.balance >= 0 ? 'text-emerald-600' : 'text-red-600'
            }`}
          >
            {totals.balance >= 0 ? '+' : ''}
            {totals.balance.toFixed(1)} h
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-800 mb-3">
          Comparatif Besoins vs Postes par discipline
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="shortLabel" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="needs" name="Besoins (h)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="postes" name="Postes (h)" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Discipline</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">Besoins (h)</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">Postes (h)</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">Solde (HSA / BMP)</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-700">Remarques TRMD</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map(({ discipline, needs, postes, balance }) => (
              <tr key={discipline.key} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-medium text-slate-800">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded border text-xs font-semibold ${discipline.color}`}
                  >
                    {discipline.label}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right font-medium text-slate-700">
                  {needs.toFixed(1)} h
                </td>
                <td className="px-4 py-2.5 text-right font-medium text-blue-700">
                  {postes.toFixed(1)} h
                </td>
                <td className="px-4 py-2.5 text-right font-bold">
                  <span
                    className={
                      balance > 0
                        ? 'text-emerald-600'
                        : balance < 0
                        ? 'text-red-600'
                        : 'text-slate-500'
                    }
                  >
                    {balance > 0 ? '+' : ''}
                    {balance.toFixed(1)} h
                  </span>
                </td>
                <td className="px-4 py-2">
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={remarks[discipline.key] || ''}
                    onChange={(e) => onUpdateRemark(discipline.key, e.target.value)}
                    placeholder={isReadOnly ? '' : 'Ajouter une remarque...'}
                    className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TrmdPanel;
