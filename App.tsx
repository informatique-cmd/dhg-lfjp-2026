import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { INITIAL_DISCIPLINES, INITIAL_MATIERES, CLASSES as INITIAL_CLASSES, MOCK_TEACHERS } from './constants';
import { VentilationData, TeacherAssignment, Teacher, Discipline, Matiere, VentilationAllocation, Classe, TeacherAssignmentDetail, TrmdRemarks } from './types';
import Sidebar from './components/layout/Sidebar';
import TopBar from './components/layout/TopBar';

const VentilationPanel = lazy(() => import('./components/VentilationPanel'));
const TrmdPanel = lazy(() => import('./components/TrmdPanel'));
const TeacherPanel = lazy(() => import('./components/TeacherPanel'));
const TeacherListPanel = lazy(() => import('./components/TeacherListPanel'));
const PedagogicalTeamsPanel = lazy(() => import('./components/PedagogicalTeamsPanel'));
const StructureModal = lazy(() => import('./components/StructureModal'));
const LoginModal = lazy(() => import('./components/LoginModal'));
const DisciplineLoginModal = lazy(() => import('./components/DisciplineLoginModal'));
import {
  subscribeToData,
  updateVentilationCell,
  updateBulkVentilation,
  updateTeacherAssignment,
  updateTeachersList,
  updateStructureBatch,
  updateTrmdRemark,
  updateDisciplineLock,
  saveGlobalState,
  saveAndDeployToGitHub,
  subscribeToAuth,
  logout,
  User,
} from './firebase';
import { exportVentilation, exportTrmd, exportTeachers, exportAssignments, exportTeams } from './components/exportUtils';
import {
  migrateMatieresNonDestructive,
  sortMatieresByDisciplines,
} from './utils/dhgHelpers';

const TAB_STORAGE_KEY = 'dhg_active_tab';

const App: React.FC = () => {
  // --- Auth State ---
  const [user, setUser] = useState<User | null>(null); // Admin User
  const [disciplineSession, setDisciplineSession] = useState<{ key: string; label: string } | null>(null); // Teacher Login

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isDisciplineLoginModalOpen, setIsDisciplineLoginModalOpen] = useState(false);

  // --- App State ---
  const [activeTab, setActiveTab] = useState<'ventilation' | 'trmd' | 'teacher_list' | 'teachers' | 'teams'>(() => {
    const saved = localStorage.getItem(TAB_STORAGE_KEY);
    return (saved as 'ventilation' | 'trmd' | 'teacher_list' | 'teachers' | 'teams') || 'ventilation';
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  // Data State
  const [disciplines, setDisciplines] = useState<Discipline[]>(INITIAL_DISCIPLINES);
  const [matieres, setMatieres] = useState<Matiere[]>(() =>
    sortMatieresByDisciplines(INITIAL_MATIERES, INITIAL_DISCIPLINES)
  );
  const [classes, setClasses] = useState<Classe[]>(INITIAL_CLASSES);

  const [ventilationData, setVentilationData] = useState<VentilationData>({});
  const [teachers, setTeachers] = useState<Teacher[]>(MOCK_TEACHERS);
  const [assignments, setAssignments] = useState<TeacherAssignment>({});
  const [trmdRemarks, setTrmdRemarks] = useState<TrmdRemarks>({});

  // UI State
  const [isStructureModalOpen, setIsStructureModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Determine Access Rights
  // Admin only if user exists AND is NOT anonymous
  const isAdmin = !!user && !user.isAnonymous;
  const isTeacher = !!disciplineSession;

  // Read Only logic:
  // - Admin: Never Read Only
  // - Teacher: Read Only EVERYWHERE except in TeacherPanel for their specific discipline (handled in TeacherPanel)
  // - Guest: Always Read Only
  const isGlobalReadOnly = !isAdmin;

  // --- Auth Subscription ---
  useEffect(() => {
    const unsubscribe = subscribeToAuth((u) => {
      setUser(u);
      // Only clear teacher session if a REAL admin logs in (not anonymous)
      if (u && !u.isAnonymous) {
        setDisciplineSession(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // --- Persistence of Active Tab ---
  useEffect(() => {
    localStorage.setItem(TAB_STORAGE_KEY, activeTab);
  }, [activeTab]);

  // --- Real-time Data Subscription ---
  useEffect(() => {
    const unsubscribe = subscribeToData((data) => {
      if (data) {
        const nextDisciplines: Discipline[] = Array.isArray(data.disciplines)
          ? data.disciplines
          : INITIAL_DISCIPLINES;
        const nextClasses: Classe[] = Array.isArray(data.classes) ? data.classes : INITIAL_CLASSES;
        const nextVentilation: VentilationData =
          data.ventilationData && typeof data.ventilationData === 'object' ? data.ventilationData : {};

        setDisciplines(nextDisciplines);
        setClasses(nextClasses);
        setVentilationData(nextVentilation);

        const rawMatieres: Matiere[] = Array.isArray(data.matieres)
          ? data.matieres
          : INITIAL_MATIERES;
        const migratedMatieres = migrateMatieresNonDestructive(
          rawMatieres,
          nextDisciplines,
          nextClasses,
          nextVentilation,
          INITIAL_MATIERES
        );
        setMatieres(migratedMatieres);

        if (data.trmdRemarks) setTrmdRemarks(data.trmdRemarks);

        // --- Assignment Migration Logic ---
        if (data.assignments) {
          const migratedAssignments: TeacherAssignment = {};
          Object.keys(data.assignments).forEach((tId) => {
            migratedAssignments[tId] = {};
            const tData = data.assignments[tId];
            if (!tData) return;

            Object.keys(tData).forEach((cId) => {
              migratedAssignments[tId][cId] = {};
              const cData = tData[cId];
              if (!cData) return;

              Object.keys(cData).forEach((mId) => {
                const val = cData[mId];
                if (typeof val === 'number') {
                  migratedAssignments[tId][cId][mId] = { whole: val, split: 0, ap: 0 };
                } else if (typeof val === 'object') {
                  migratedAssignments[tId][cId][mId] = {
                    whole: val.whole || 0,
                    split: val.split || 0,
                    ap: val.ap || 0,
                  };
                }
              });
            });
          });
          setAssignments(migratedAssignments);
        } else {
          setAssignments({});
        }

        // Handle Legacy Teacher Data Migration if needed
        if (data.teachers) {
          const migratedTeachers = data.teachers.map((t: any) => {
            if (t.disciplines) return t;
            return {
              ...t,
              disciplines: t.disciplineKey
                ? [{ disciplineKey: t.disciplineKey, postHours: t.contractHours }]
                : [],
            };
          });
          setTeachers(migratedTeachers);
        } else {
          setTeachers(MOCK_TEACHERS);
        }
        setIsOffline(false);
      } else {
        console.log('Waiting for data initialization...');
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // --- Handlers (Now calling Atomic Updates) ---

  const handleVentilationUpdate = (
    classId: string,
    matiereId: string,
    field: keyof VentilationAllocation,
    hours: number | undefined
  ) => {
    if (!isAdmin) return;

    const currentAlloc: VentilationAllocation = ventilationData[classId]?.[matiereId] || {
      whole: 0,
      split: 0,
      ap: 0,
    };
    const newAlloc = { ...currentAlloc };
    if (hours === undefined) {
      delete (newAlloc as any)[field];
    } else {
      (newAlloc as any)[field] = hours;
    }

    updateVentilationCell(classId, matiereId, newAlloc);
  };

  const handleBulkVentilationUpdate = (
    updates: { classId: string; matiereId: string; values: VentilationAllocation }[]
  ) => {
    if (!isAdmin) return;
    updateBulkVentilation(updates);
  };

  const handleAssignTeacher = (
    teacherId: string,
    classId: string,
    matiereId: string,
    type: keyof TeacherAssignmentDetail,
    hours: number
  ) => {
    if (!isAdmin && !isTeacher) return;
    updateTeacherAssignment(teacherId, classId, matiereId, type, hours);
  };

  const handleUpdateTrmdRemark = (disciplineKey: string, remark: string) => {
    if (!isAdmin) return;
    updateTrmdRemark(disciplineKey, remark);
  };

  // --- Teacher CRUD Handlers ---

  const handleAddTeacher = (newTeacher: Teacher) => {
    if (!isAdmin) return;
    const updatedTeachers = [...teachers, newTeacher];
    updateTeachersList(updatedTeachers);
  };

  const handleUpdateTeacher = (id: string, updates: Partial<Teacher>) => {
    if (!isAdmin) return;
    const updatedTeachers = teachers.map((t) => (t.id === id ? { ...t, ...updates } : t));
    updateTeachersList(updatedTeachers);
  };

  const handleDeleteTeacher = (id: string) => {
    if (!isAdmin) return;
    const updatedTeachers = teachers.filter((t) => t.id !== id);
    updateTeachersList(updatedTeachers);
  };

  // --- Structure Management Handler (Admin Only) ---

  const handleSaveStructure = (structure: {
    disciplines: Discipline[];
    matieres: Matiere[];
    classes: Classe[];
  }) => {
    if (!isAdmin) return;
    const sortedMatieres = sortMatieresByDisciplines(structure.matieres, structure.disciplines);
    updateStructureBatch({
      disciplines: structure.disciplines,
      matieres: sortedMatieres,
      classes: structure.classes,
    });
    setSaveFeedback({
      type: 'info',
      message:
        'Structure enregistrée et appliquée au tableau. Pensez à cliquer sur « Enregistrer & Publier » dans la barre latérale pour publier vos modifications en ligne.',
    });
  };

  const handleToggleDisciplineLock = (key: string, isLocked: boolean) => {
    if (!isAdmin) return;
    updateDisciplineLock(key, isLocked, disciplines);
  };

  // --- Force Save (Admin Only - Backup/Init + GitHub/Vercel Sync) ---
  const handleForceSave = async () => {
    if (!isAdmin || isSaving) return;
    setIsSaving(true);
    setSaveFeedback(null);
    const sortedMatieres = sortMatieresByDisciplines(matieres, disciplines);
    const state = {
      disciplines,
      matieres: sortedMatieres,
      classes,
      ventilationData,
      teachers,
      assignments,
      trmdRemarks,
    };
    try {
      await saveGlobalState(state);
      const result = await saveAndDeployToGitHub(state);
      setSaveFeedback({
        type: result.savedToGitHub ? 'success' : 'error',
        message: result.message,
      });
    } catch (err: any) {
      setSaveFeedback({
        type: 'error',
        message: err?.message || "Erreur lors de l'enregistrement.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTeacherLogin = (discipline: Discipline) => {
    setDisciplineSession({ key: discipline.key, label: discipline.label });
    setActiveTab('teachers');
  };

  // --- Export Handler ---
  const handleExport = () => {
    switch (activeTab) {
      case 'ventilation':
        exportVentilation(classes, matieres, disciplines, ventilationData);
        break;
      case 'trmd':
        exportTrmd(disciplines, matieres, classes, ventilationData, teachers, trmdRemarks);
        break;
      case 'teacher_list':
        exportTeachers(teachers, disciplines);
        break;
      case 'teachers':
        exportAssignments(teachers, assignments, classes, matieres, disciplines);
        break;
      case 'teams':
        exportTeams(classes, matieres, disciplines, teachers, assignments);
        break;
    }
  };

  // --- Render Helpers ---

  const renderContent = () => {
    switch (activeTab) {
      case 'ventilation':
        return (
          <VentilationPanel
            classes={classes}
            disciplines={disciplines}
            matieres={matieres}
            data={ventilationData}
            onUpdate={handleVentilationUpdate}
            onBulkUpdate={handleBulkVentilationUpdate}
            onOpenStructure={() => setIsStructureModalOpen(true)}
            isReadOnly={isGlobalReadOnly}
          />
        );
      case 'trmd':
        return (
          <TrmdPanel
            disciplines={disciplines}
            matieres={matieres}
            ventilationData={ventilationData}
            teachers={teachers}
            classes={classes}
            remarks={trmdRemarks}
            onUpdateRemark={handleUpdateTrmdRemark}
            isReadOnly={isGlobalReadOnly}
          />
        );
      case 'teacher_list':
        return (
          <TeacherListPanel
            teachers={teachers}
            disciplines={disciplines}
            onAddTeacher={handleAddTeacher}
            onUpdateTeacher={handleUpdateTeacher}
            onDeleteTeacher={handleDeleteTeacher}
            isReadOnly={isGlobalReadOnly}
          />
        );
      case 'teachers':
        return (
          <TeacherPanel
            teachers={teachers}
            disciplines={disciplines}
            matieres={matieres}
            classes={classes}
            ventilationData={ventilationData}
            assignments={assignments}
            onAssign={handleAssignTeacher}
            onAddTeacher={handleAddTeacher}
            onToggleLock={handleToggleDisciplineLock}
            isAdmin={isAdmin}
            isReadOnly={!isAdmin && !isTeacher}
            restrictedDisciplineKey={disciplineSession?.key}
          />
        );
      case 'teams':
        return (
          <PedagogicalTeamsPanel
            classes={classes}
            disciplines={disciplines}
            matieres={matieres}
            teachers={teachers}
            assignments={assignments}
          />
        );
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="animate-spin text-blue-600 w-12 h-12 mb-4 mx-auto" />
          <h2 className="text-xl font-semibold text-slate-700">Synchronisation des données...</h2>
          <p className="text-slate-500 text-sm mt-2">Chargement de la dernière version enregistrée</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isOffline={isOffline}
        saveStatus={saveFeedback?.type || 'success'}
        isSaving={isSaving}
        onSave={handleForceSave}
        user={user}
        disciplineSession={disciplineSession}
        onLoginClick={() => setIsLoginModalOpen(true)}
        onDisciplineLoginClick={() => setIsDisciplineLoginModalOpen(true)}
        onLogoutClick={() => {
          logout();
          setDisciplineSession(null);
          setSaveFeedback(null);
        }}
      />

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <TopBar activeTab={activeTab} onExport={handleExport} />

        {saveFeedback && (
          <div
            className={`px-6 py-2.5 text-xs flex items-center justify-between border-b shrink-0 ${
              saveFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : saveFeedback.type === 'error'
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            <span>{saveFeedback.message}</span>
            <button
              onClick={() => setSaveFeedback(null)}
              className="ml-4 font-semibold underline hover:no-underline"
            >
              Fermer
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-hidden p-6 relative">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 className="animate-spin text-blue-600 w-5 h-5" />
                  <span>Chargement de la vue...</span>
                </div>
              </div>
            }
          >
            {renderContent()}
          </Suspense>
        </div>
      </main>

      {/* Modals */}
      <Suspense fallback={null}>
        {isStructureModalOpen && (
          <StructureModal
            isOpen={isStructureModalOpen}
            onClose={() => setIsStructureModalOpen(false)}
            disciplines={disciplines}
            matieres={matieres}
            classes={classes}
            onSaveStructure={handleSaveStructure}
          />
        )}

        {isLoginModalOpen && (
          <LoginModal
            isOpen={isLoginModalOpen}
            onClose={() => setIsLoginModalOpen(false)}
          />
        )}

        {isDisciplineLoginModalOpen && (
          <DisciplineLoginModal
            isOpen={isDisciplineLoginModalOpen}
            onClose={() => setIsDisciplineLoginModalOpen(false)}
            disciplines={disciplines}
            onLogin={handleTeacherLogin}
          />
        )}
      </Suspense>
    </div>
  );
};

export default App;