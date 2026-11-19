import React from 'react';
import { Download } from 'lucide-react';

type ActiveTab = 'ventilation' | 'trmd' | 'teacher_list' | 'teachers' | 'teams';

interface TopBarProps {
  activeTab: ActiveTab;
  onExport: () => void;
}

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  ventilation: {
    title: 'Ventilation Horaire (DHG)',
    subtitle: 'Répartition des heures classe entière, dédoublées et AP par classe et matière',
  },
  trmd: {
    title: 'TRMD — Tableau de Répartition des Moyens',
    subtitle: 'Comparaison des besoins horaires et des postes par discipline',
  },
  teacher_list: {
    title: 'Liste des Enseignants',
    subtitle: 'Gestion des contrats, obligations réglementaires et disciplines rattachées',
  },
  teachers: {
    title: 'Répartition des Services',
    subtitle: 'Affectation des classes et des heures aux enseignants par discipline',
  },
  teams: {
    title: 'Équipes Pédagogiques',
    subtitle: 'Vue synthétique des enseignants affectés par classe',
  },
};

const TopBar: React.FC<TopBarProps> = ({ activeTab, onExport }) => {
  const info = TAB_TITLES[activeTab];

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">{info.title}</h2>
        <p className="text-xs text-slate-500">{info.subtitle}</p>
      </div>
      <button
        onClick={onExport}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors"
      >
        <Download className="w-4 h-4" />
        <span>Exporter CSV</span>
      </button>
    </header>
  );
};

export default TopBar;
