import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { INITIAL_DISCIPLINES, INITIAL_MATIERES, CLASSES as INITIAL_CLASSES, MOCK_TEACHERS } from './constants';
import {
  VentilationData,
  TeacherAssignment,
  Teacher,
  Discipline,
  Matiere,
  VentilationAllocation,
  Classe,
  TeacherAssignmentDetail,
  TrmdRemarks,
} from './types';
import Sidebar from './components/layout/Sidebar';
import TopBar from './components/layout/TopBar';
import ToastContainer, { ToastItem } from './components/ToastContainer';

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
  updateStructureData,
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
  ensureDistinctDisciplineColors,
  migrateMatieresNonDestructive,
  sortMatieresByDisciplines,
} from './utils/dhgHelpers';

const TAB_STORAGE_KEY = 'dhg_active_tab';

const App: React.FC = () => {
  // --- Auth State ---
  const [user, setUser] = useState<User | null>(null);
  const [disciplineSession, setDisciplineSession] = useState<{ key: string; label: string } | null>(null);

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
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const isAdmin = !!user && !user.isAnonymous;
  const isTeacher = !!disciplineSession;
  const isGlobalReadOnly = !isAdmin;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      type: 'success' | 'info' | 'warning' | 'error' = 'success',
      withPublishReminder = false
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const subMessage = withPublishReminder
        ? 'Modification locale — cliquez sur « Enregistrer & Publier » pour la mettre en ligne.'
        : undefined;
      setToasts((prev) => [...prev.slice(-3), { id, message, subMessage, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // --- Auth Subscription ---
  useEffect(() => {
    const unsubscribe = subscribeToAuth((u) => {
      setUser(u);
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
        const rawDisciplines: Discipline[] = Array.isArray(data.disciplines)
          ? data.disciplines
          : INITIAL_DISCIPLINES;
        const nextDisciplines = ensureDistinctDisciplineColors(rawDisciplines);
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
        setHasUnpublishedChanges(Boolean(data._dirty));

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

  // --- Handlers ---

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

    setHasUnpublishedChanges(true);
    updateVentilationCell(classId, matiereId, newAlloc);
  };

  const handleBulkVentilationUpdate = (
    updates: { classId: string; matiereId: string; values: VentilationAllocation }[],
    reason?: 'prefill_bo' | 'reset'
  ) => {
    if (!isAdmin) return;
    setHasUnpublishedChanges(true);
    updateBulkVentilation(updates);
    if (reason === 'prefill_bo') {
      showToast('Heures B.O. appliquées au tableau', 'success', true);
    } else if (reason === 'reset') {
      showToast('Tableau DHG remis à zéro', 'info', true);
    }
  };

  const handleUpdateOfficialHours = (
    matiereId: string,
    level: string,
    hours: number | undefined
  ) => {
    if (!isAdmin) return;
    const updatedMatieres = matieres.map((m) => {
      if (m.id !== matiereId) return m;
      const nextOfficialHours: Record<string, number> = { ...(m.officialHours || {}) };
      if (hours === undefined) {
        delete nextOfficialHours[level];
      } else {
        nextOfficialHours[level] = hours;
      }
      return {
        ...m,
        officialHours: nextOfficialHours,
      };
    });
    setHasUnpublishedChanges(true);
    updateStructureData('matieres', updatedMatieres);
    showToast('Heures B.O. modifiées', 'success', true);
  };

  const handleAssignTeacher = (
    teacherId: string,
    classId: string,
    matiereId: string,
    type: keyof TeacherAssignmentDetail,
    hours: number
  ) => {
    if (!isAdmin && !isTeacher) return;
    setHasUnpublishedChanges(true);
    updateTeacherAssignment(teacherId, classId, matiereId, type, hours);
  };

  const handleUpdateTrmdRemark = (disciplineKey: string, remark: string) => {
    if (!isAdmin) return;
    setHasUnpublishedChanges(true);
    updateTrmdRemark(disciplineKey, remark);
  };

  // --- Teacher CRUD Handlers ---

  const handleAddTeacher = (newTeacher: Teacher) => {
    if (!isAdmin) return;
    const updatedTeachers = [...teachers, newTeacher];
    setHasUnpublishedChanges(true);
    updateTeachersList(updatedTeachers);
    showToast('Enseignant ajouté avec succès', 'success', true);
  };

  const handleUpdateTeacher = (id: string, updates: Partial<Teacher>) => {
    if (!isAdmin) return;
    const updatedTeachers = teachers.map((t) => (t.id === id ? { ...t, ...updates } : t));
    setHasUnpublishedChanges(true);
    updateTeachersList(updatedTeachers);
    showToast('Enseignant mis à jour', 'success', true);
  };

  const handleDeleteTeacher = (id: string) => {
    if (!isAdmin) return;
    const updatedTeachers = teachers.filter((t) => t.id !== id);
    const updatedAssignments = { ...assignments };
    delete updatedAssignments[id];
    setHasUnpublishedChanges(true);
    saveGlobalState({ teachers: updatedTeachers, assignments: updatedAssignments });
    showToast('Enseignant supprimé', 'info', true);
  };

  // --- Structure Management Handler (Admin Only) ---

  const handleSaveStructure = (structure: {
    disciplines: Discipline[];
    matieres: Matiere[];
    classes: Classe[];
  }) => {
    if (!isAdmin) return;
    const coloredDisciplines = ensureDistinctDisciplineColors(structure.disciplines);
    const sortedMatieres = sortMatieresByDisciplines(structure.matieres, coloredDisciplines);

    const remainingDiscKeys = new Set(coloredDisciplines.map((d) => d.key));
    const remainingMatIds = new Set(sortedMatieres.map((m) => m.id));
    const remainingClassIds = new Set(structure.classes.map((c) => c.id));

    const hasDeletedItems =
      disciplines.some((d) => !remainingDiscKeys.has(d.key)) ||
      matieres.some((m) => !remainingMatIds.has(m.id)) ||
      classes.some((c) => !remainingClassIds.has(c.id));

    setHasUnpublishedChanges(true);

    if (hasDeletedItems) {
      const cleanedVentilation: VentilationData = {};
      Object.entries(ventilationData).forEach(([cId, cObj]) => {
        if (!remainingClassIds.has(cId) || !cObj) return;
        const filteredMats: Record<string, VentilationAllocation> = {};
        Object.entries(cObj).forEach(([mId, alloc]) => {
          if (remainingMatIds.has(mId)) {
            filteredMats[mId] = alloc;
          }
        });
        cleanedVentilation[cId] = filteredMats;
      });

      const cleanedAssignments: TeacherAssignment = {};
      Object.entries(assignments).forEach(([tId, tObj]) => {
        if (!tObj) return;
        const nextT: Record<string, Record<string, TeacherAssignmentDetail>> = {};
        Object.entries(tObj).forEach(([cId, cObj]) => {
          if (!remainingClassIds.has(cId) || !cObj) return;
          const nextC: Record<string, TeacherAssignmentDetail> = {};
          Object.entries(cObj).forEach(([mId, detail]) => {
            if (remainingMatIds.has(mId)) {
              nextC[mId] = detail;
            }
          });
          if (Object.keys(nextC).length > 0) {
            nextT[cId] = nextC;
          }
        });
        cleanedAssignments[tId] = nextT;
      });

      const cleanedRemarks: TrmdRemarks = {};
      Object.entries(trmdRemarks).forEach(([dKey, val]) => {
        if (remainingDiscKeys.has(dKey)) {
          cleanedRemarks[dKey] = val;
        }
      });

      const cleanedTeachers = teachers.map((t) => ({
        ...t,
        disciplines: t.disciplines.filter((td) => remainingDiscKeys.has(td.disciplineKey)),
      }));

      saveGlobalState({
        disciplines: coloredDisciplines,
        matieres: sortedMatieres,
        classes: structure.classes,
        ventilationData: cleanedVentilation,
        assignments: cleanedAssignments,
        trmdRemarks: cleanedRemarks,
        teachers: cleanedTeachers,
      });
    } else {
      updateStructureBatch({
        disciplines: coloredDisciplines,
        matieres: sortedMatieres,
        classes: structure.classes,
      });
    }

    showToast('Structure mise à jour', 'success', true);
    setSaveFeedback({
      type: 'info',
      message:
        'Structure enregistrée et appliquée au tableau. Cliquez sur « Enregistrer & Publier » dans la barre latérale pour publier vos modifications en ligne.',
    });
  };

  const handleToggleDisciplineLock = (key: string, isLocked: boolean) => {
    if (!isAdmin) return;
    setHasUnpublishedChanges(true);
    updateDisciplineLock(key, isLocked, disciplines);
    showToast(isLocked ? 'Saisie discipline verrouillée' : 'Saisie discipline déverrouillée', 'info', true);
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
      if (result.savedToGitHub) {
        setHasUnpublishedChanges(false);
        showToast('Données enregistrées et publiées sur GitHub', 'success');
      } else {
        showToast(result.message, 'error');
      }
      setSaveFeedback({
        type: result.savedToGitHub ? 'success' : 'error',
        message: result.message,
      });
    } catch (err: any) {
      const errMsg = err?.message || "Erreur lors de l'enregistrement.";
      showToast(errMsg, 'error');
      setSaveFeedback({
        type: 'error',
        message: errMsg,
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
            onUpdateOfficialHours={handleUpdateOfficialHours}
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
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isOffline={isOffline}
        saveStatus={saveFeedback?.type || 'success'}
        isSaving={isSaving}
        hasUnpublishedChanges={hasUnpublishedChanges}
        onSave={handleForceSave}
        user={user}
        disciplineSession={disciplineSession}
        onLoginClick={() => setIsLoginModalOpen(true)}
        onDisciplineLoginClick={() => setIsDisciplineLoginModalOpen(true)}
        onLogoutClick={() => {
          logout();
          setDisciplineSession(null);
          setSaveFeedback(null);
          showToast('Session déconnectée — mode lecture seule', 'info');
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
            onNotify={(msg, type) => showToast(msg, type, true)}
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