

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
    updateStructureData,
    updateTrmdRemark,
    updateDisciplineLock,
    saveGlobalState,
    saveAndDeployToGitHub,
    subscribeToAuth, 
    logout,
    User
} from './firebase';
import { exportVentilation, exportTrmd, exportTeachers, exportAssignments, exportTeams } from './components/exportUtils';

const TAB_STORAGE_KEY = 'dhg_active_tab';

const App: React.FC = () => {
  // --- Auth State ---
  const [user, setUser] = useState<User | null>(null); // Admin User
  const [disciplineSession, setDisciplineSession] = useState<{ key: string, label: string } | null>(null); // Teacher Login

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
  const [matieres, setMatieres] = useState<Matiere[]>(INITIAL_MATIERES);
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
            // Update local state whenever Firestore changes
            if (data.disciplines) setDisciplines(data.disciplines);
            
            // Handle Matieres with Official Hours Sync
            if (data.matieres) {
                // Synchronisation forcée des heures officielles (B.O.) depuis les constantes
                // Cela permet que la modification du code (constants.ts) prenne le pas sur la DB pour les heures B.O.
                const syncedMatieres = data.matieres.map((m: Matiere) => {
                    const ref = INITIAL_MATIERES.find(im => im.id === m.id);
                    if (ref) {
                        return { ...m, officialHours: ref.officialHours };
                    }
                    return m;
                });
                setMatieres(syncedMatieres);
            } else {
                setMatieres(INITIAL_MATIERES);
            }

            if (data.classes) setClasses(data.classes);
            if (data.ventilationData) setVentilationData(data.ventilationData);
            if (data.trmdRemarks) setTrmdRemarks(data.trmdRemarks);
            
            // --- Assignment Migration Logic ---
            // Convert old 'number' format to 'AssignmentDetail' format if necessary
            if (data.assignments) {
                const migratedAssignments: TeacherAssignment = {};
                // We use a deep copy approach to sanitize data
                Object.keys(data.assignments).forEach(tId => {
                    migratedAssignments[tId] = {};
                    const tData = data.assignments[tId];
                    if (!tData) return;

                    Object.keys(tData).forEach(cId => {
                        migratedAssignments[tId][cId] = {};
                        const cData = tData[cId];
                        if (!cData) return;

                        Object.keys(cData).forEach(mId => {
                            const val = cData[mId];
                            if (typeof val === 'number') {
                                // Legacy format: assume it's WHOLE hours or undefined distribution
                                // For safety, put it in WHOLE, user can redistribute.
                                migratedAssignments[tId][cId][mId] = { whole: val, split: 0, ap: 0 };
                            } else if (typeof val === 'object') {
                                // Correct format
                                migratedAssignments[tId][cId][mId] = { 
                                    whole: val.whole || 0,
                                    split: val.split || 0,
                                    ap: val.ap || 0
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
                        disciplines: t.disciplineKey ? [{ disciplineKey: t.disciplineKey, postHours: t.contractHours }] : []
                    };
                });
                setTeachers(migratedTeachers);
            } else {
                setTeachers(MOCK_TEACHERS);
            }
            setIsOffline(false);
        } else {
             // No document found - Initialize with defaults if needed, or wait for admin to create
             console.log("Waiting for data initialization...");
        }
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);


  // --- Handlers (Now calling Atomic Updates) ---

  const handleVentilationUpdate = (classId: string, matiereId: string, field: keyof VentilationAllocation, hours: number | undefined) => {
    // Only Admin can update ventilation
    if (!isAdmin) return;

    // Optimistic Update (optional, but let's rely on Snapshot for simplicity and consistency first)
    // We construct the new allocation object
    const currentAlloc: VentilationAllocation = ventilationData[classId]?.[matiereId] || { whole: 0, split: 0, ap: 0 };
    const newAlloc = { ...currentAlloc };
    if (hours === undefined) {
        delete (newAlloc as any)[field];
    } else {
        (newAlloc as any)[field] = hours;
    }
    
    // Fire and forget
    updateVentilationCell(classId, matiereId, newAlloc);
  };

  const handleBulkVentilationUpdate = (updates: { classId: string; matiereId: string; values: VentilationAllocation }[]) => {
    if (!isAdmin) return;
    updateBulkVentilation(updates);
  };

  const handleAssignTeacher = (teacherId: string, classId: string, matiereId: string, type: keyof TeacherAssignmentDetail, hours: number) => {
    // Admin OR Teacher (for their discipline) can assign
    if (!isAdmin && !isTeacher) return;
    
    // Safety check for Teacher mode is done in TeacherPanel UI, 
    // but Firestore Rules should also enforce this eventually.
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
    const updatedTeachers = teachers.map(t => t.id === id ? { ...t, ...updates } : t);
    updateTeachersList(updatedTeachers);
  };

  const handleDeleteTeacher = (id: string) => {
    if (!isAdmin) return;
    const updatedTeachers = teachers.filter(t => t.id !== id);
    updateTeachersList(updatedTeachers);
    // Note: We leave orphan assignments for now, or we could clean them up.
  };

  // --- Structure Management Handlers (Admin Only) ---

  const handleUpdateDiscipline = (key: string, updates: Partial<Discipline>) => {
    if (!isAdmin) return;
    const updated = disciplines.map(d => d.key === key ? { ...d, ...updates } : d);
    updateStructureData('disciplines', updated);
  };

  const handleAddDiscipline = (discipline: Discipline) => {
    if (!isAdmin) return;
    const updated = [...disciplines, discipline];
    updateStructureData('disciplines', updated);
  };

  const handleRemoveDiscipline = (key: string) => {
    if (!isAdmin) return;
    const updated = disciplines.filter(d => d.key !== key);
    updateStructureData('disciplines', updated);
    // Also remove matieres
    const updatedMatieres = matieres.filter(m => m.disciplineKey !== key);
    updateStructureData('matieres', updatedMatieres);
  };

  const handleUpdateMatiere = (id: string, updates: Partial<Matiere>) => {
    if (!isAdmin) return;
    const updated = matieres.map(m => m.id === id ? { ...m, ...updates } : m);
    updateStructureData('matieres', updated);
  };

  const handleAddMatiere = (matiere: Matiere) => {
    if (!isAdmin) return;
    const updated = [...matieres, matiere];
    updateStructureData('matieres', updated);
  };

  const handleRemoveMatiere = (id: string) => {
    if (!isAdmin) return;
    const updated = matieres.filter(m => m.id !== id);
    updateStructureData('matieres', updated);
  };

  const handleAddClass = (newClass: Classe) => {
    if (!isAdmin) return;
    const updated = [...classes, newClass];
    updateStructureData('classes', updated);
  };

  const handleUpdateClass = (id: string, updates: Partial<Classe>) => {
    if (!isAdmin) return;
    const updated = classes.map(c => c.id === id ? { ...c, ...updates } : c);
    updateStructureData('classes', updated);
  };

  const handleRemoveClass = (id: string) => {
    if (!isAdmin) return;
    const updated = classes.filter(c => c.id !== id);
    updateStructureData('classes', updated);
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
    const state = { disciplines, matieres, classes, ventilationData, teachers, assignments, trmdRemarks };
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
      setActiveTab('teachers'); // Redirect to assignment panel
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
            // Teacher Panel is Read Only IF (User is Guest) OR (User is Teacher AND Discipline mismatch - handled inside)
            // Actually, we pass isReadOnly as false for teachers, but pass restrictedDisciplineKey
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
            onUpdateDiscipline={handleUpdateDiscipline}
            onAddDiscipline={handleAddDiscipline}
            onRemoveDiscipline={handleRemoveDiscipline}
            onUpdateMatiere={handleUpdateMatiere}
            onAddMatiere={handleAddMatiere}
            onRemoveMatiere={handleRemoveMatiere}
            onAddClass={handleAddClass}
            onUpdateClass={handleUpdateClass}
            onRemoveClass={handleRemoveClass}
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