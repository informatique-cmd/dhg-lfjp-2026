import React from 'react';
import {
  Table2,
  BarChart3,
  Users,
  UserCheck,
  Layers,
  Lock,
  Unlock,
  LogOut,
  Save,
  KeyRound,
  GraduationCap,
} from 'lucide-react';
import { User } from '../../firebase';

type ActiveTab = 'ventilation' | 'trmd' | 'teacher_list' | 'teachers' | 'teams';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isOffline: boolean;
  saveStatus: string;
  isSaving: boolean;
  hasUnpublishedChanges?: boolean;
  onSave: () => void;
  user: User | null;
  disciplineSession: { key: string; label: string } | null;
  onLoginClick: () => void;
  onDisciplineLoginClick: () => void;
  onLogoutClick: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOffline,
  isSaving,
  hasUnpublishedChanges = false,
  onSave,
  user,
  disciplineSession,
  onLoginClick,
  onDisciplineLoginClick,
  onLogoutClick,
}) => {
  const isAdmin = !!user && !user.isAnonymous;
  const isTeacher = !!disciplineSession;

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'ventilation', label: 'Ventilation DHG', icon: <Table2 className="w-5 h-5" /> },
    { id: 'trmd', label: 'TRMD', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'teacher_list', label: 'Enseignants', icon: <Users className="w-5 h-5" /> },
    { id: 'teachers', label: 'Répartition', icon: <UserCheck className="w-5 h-5" /> },
    { id: 'teams', label: 'Équipes Péda.', icon: <Layers className="w-5 h-5" /> },
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0 border-r border-slate-800">
      <div className="p-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight text-white">DHG Manager</h1>
            <p className="text-xs text-slate-400">LFJP • Rentrée 2026</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-3">
        {isAdmin && (
          <div className="space-y-1.5">
            <button
              onClick={onSave}
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors disabled:opacity-50 relative"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Enregistrement...' : 'Enregistrer & Publier'}</span>
              {hasUnpublishedChanges && !isSaving && (
                <span
                  className="w-2 h-2 rounded-full bg-amber-300 ring-2 ring-emerald-700"
                  title="Modifications locales non publiées"
                />
              )}
            </button>
            {hasUnpublishedChanges && !isSaving && (
              <p className="text-[11px] text-amber-300 text-center leading-tight">
                Modifications locales à publier
              </p>
            )}
          </div>
        )}

        <div className="rounded-lg bg-slate-800/80 p-3 text-xs space-y-2.5">
          {isAdmin ? (
            <>
              <div className="flex items-center gap-2 text-emerald-400 font-medium truncate">
                <Unlock className="w-4 h-4 shrink-0" />
                <span className="truncate" title={user?.email || 'Admin connecté'}>
                  {user?.email || 'Admin connecté'}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogoutClick}
                className="w-full flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-red-950/60 hover:border-red-500/60 hover:text-red-300 font-medium transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Se déconnecter</span>
              </button>
            </>
          ) : isTeacher ? (
            <>
              <div className="flex items-center gap-2 text-amber-400 font-medium truncate">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span className="truncate">{disciplineSession?.label}</span>
              </div>
              <button
                type="button"
                onClick={onLogoutClick}
                className="w-full flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-red-950/60 hover:border-red-500/60 hover:text-red-300 font-medium transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Se déconnecter</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 text-slate-400">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Mode Lecture seule</span>
            </div>
          )}

          {!isAdmin && (
            <div className="grid grid-cols-1 gap-1.5 pt-1">
              <button
                onClick={onLoginClick}
                className="w-full px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 font-medium text-left flex items-center gap-2 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-blue-400" />
                <span>Connexion Direction</span>
              </button>
              <button
                onClick={onDisciplineLoginClick}
                className="w-full px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 font-medium text-left flex items-center gap-2 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Accès Discipline</span>
              </button>
            </div>
          )}
        </div>

        {isOffline && (
          <p className="text-[11px] text-amber-400 text-center">Mode hors ligne</p>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
