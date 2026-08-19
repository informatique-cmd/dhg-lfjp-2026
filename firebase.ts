

import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  onSnapshot, 
  updateDoc, 
  setDoc, 
  getDoc 
} from "firebase/firestore";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  signInAnonymously,
  signOut, 
  onAuthStateChanged, 
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup
} from "firebase/auth";
import { VentilationAllocation, Teacher, Discipline, Matiere, Classe, TeacherAssignmentDetail } from "./types";

// --- Configuration Firebase ---
const firebaseConfig = {
  apiKey: "AIzaSyAObmDKNZsTwtK-6wu21ljXAiwIC6TNttY",
  authDomain: "dhg-lfjp.firebaseapp.com",
  projectId: "dhg-lfjp",
  storageBucket: "dhg-lfjp.firebasestorage.app",
  messagingSenderId: "268771338590",
  appId: "1:268771338590:web:53d5d0ca026f8682f307cf",
  measurementId: "G-J38T9HJ9M5"
};

// Initialisation
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
export const auth = getAuth(app);

export type User = FirebaseUser;

// Référence du document principal
const DOC_PATH = "dhg/lfjp_2026"; 
const docRef = doc(db, DOC_PATH);

// Helper pour gérer les erreurs d'écriture
const handleWriteError = (error: any, context: string) => {
    // Log only safe properties to avoid Circular Structure error
    console.error(`Erreur ${context}:`, error.code || 'NoCode', error.message || 'NoMessage');
    
    if (error.code === 'permission-denied') {
        alert("Sauvegarde refusée : Vous n'avez pas la permission de modifier ces données.\n\nVérifiez que vous êtes bien connecté (le cadenas doit être fermé ou votre discipline affichée).");
    } else {
        console.warn("Erreur d'écriture non critique ou réseau:", error.message);
    }
};

// --- Fonctions de Données (Firestore Temps Réel) ---

// S'abonner aux données en temps réel (Lecture)
export const subscribeToData = (callback: (data: any) => void) => {
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            callback(docSnap.data());
        } else {
            // Si le document n'existe pas encore
            console.log("Document introuvable sur Firestore (chemin: " + DOC_PATH + ")");
            callback(null);
        }
    }, (error) => {
        // Avoid circular structure error by logging only the message
        console.error("Erreur d'abonnement Firestore:", error.code, error.message);
    });

    return unsubscribe;
};

// Sauvegarde globale (Utilisé pour l'initialisation ou forcer une sauvegarde complète)
export const saveGlobalState = async (data: any) => {
  try {
    await setDoc(docRef, data, { merge: true });
    console.log("Sauvegarde globale réussie sur " + DOC_PATH);
  } catch (e: any) {
    handleWriteError(e, "saveGlobalState");
    throw e;
  }
};

// --- Mises à jour Atomiques (Granulaires pour éviter les conflits) ---

// Met à jour une seule cellule de ventilation
export const updateVentilationCell = async (classId: string, matiereId: string, allocation: VentilationAllocation) => {
    try {
        const fieldPath = `ventilationData.${classId}.${matiereId}`;
        await updateDoc(docRef, {
            [fieldPath]: allocation
        });
    } catch (e: any) {
        // Fallback: Si le document n'existe pas ou erreur de chemin, on merge
        try {
            const updateObj: any = { ventilationData: { [classId]: { [matiereId]: allocation } } };
            await setDoc(docRef, updateObj, { merge: true });
        } catch (e2: any) {
            handleWriteError(e2, "updateVentilationCell");
        }
    }
};

// Met à jour plusieurs cellules en une fois (ex: Mutualisation)
export const updateBulkVentilation = async (updates: { classId: string, matiereId: string, values: VentilationAllocation }[]) => {
    if (updates.length === 0) return;
    
    try {
        const updatePayload: Record<string, any> = {};
        updates.forEach(u => {
            updatePayload[`ventilationData.${u.classId}.${u.matiereId}`] = u.values;
        });
        await updateDoc(docRef, updatePayload);
    } catch (e: any) {
        try {
            const deepObj: any = { ventilationData: {} };
            updates.forEach(u => {
                if (!deepObj.ventilationData[u.classId]) deepObj.ventilationData[u.classId] = {};
                deepObj.ventilationData[u.classId][u.matiereId] = u.values;
            });
            await setDoc(docRef, deepObj, { merge: true });
        } catch (e2: any) {
            handleWriteError(e2, "updateBulkVentilation");
        }
    }
};

// Met à jour l'affectation d'un enseignant (Détail: Whole, Split ou AP)
export const updateTeacherAssignment = async (teacherId: string, classId: string, matiereId: string, type: keyof TeacherAssignmentDetail, hours: number) => {
    try {
        // We update a specific leaf: assignments.teacherId.classId.matiereId.whole (for example)
        const fieldPath = `assignments.${teacherId}.${classId}.${matiereId}.${type}`;
        await updateDoc(docRef, {
            [fieldPath]: hours
        });
    } catch (e: any) {
        try {
            // Deep Merge fallback
            // We need to be careful not to overwrite the whole object if we just want to update one field
            // But setDoc with merge: true handles nested objects well
            const updateObj: any = { 
                assignments: { 
                    [teacherId]: { 
                        [classId]: { 
                            [matiereId]: { [type]: hours } 
                        } 
                    } 
                } 
            };
            await setDoc(docRef, updateObj, { merge: true });
        } catch (e2: any) {
            handleWriteError(e2, "updateTeacherAssignment");
        }
    }
};

// Met à jour la liste complète des enseignants (Ajout/Modif/Suppr)
export const updateTeachersList = async (teachers: any[]) => {
    try {
        await updateDoc(docRef, { teachers });
    } catch (e: any) {
        try {
            await setDoc(docRef, { teachers }, { merge: true });
        } catch (e2: any) {
            handleWriteError(e2, "updateTeachersList");
        }
    }
};

// Met à jour les données structurelles (Disciplines, Matières, Classes)
export const updateStructureData = async (field: 'disciplines' | 'matieres' | 'classes', fieldData: any[]) => {
    try {
        await updateDoc(docRef, { [field]: fieldData });
    } catch (e: any) {
        try {
            await setDoc(docRef, { [field]: fieldData }, { merge: true });
        } catch (e2: any) {
            handleWriteError(e2, "updateStructureData");
        }
    }
};

// Met à jour le verrouillage d'une discipline
export const updateDisciplineLock = async (disciplineKey: string, isLocked: boolean, currentDisciplines: Discipline[]) => {
    try {
        const updatedDisciplines = currentDisciplines.map(d => 
            d.key === disciplineKey ? { ...d, isLocked } : d
        );
        await updateDoc(docRef, { disciplines: updatedDisciplines });
    } catch (e: any) {
        handleWriteError(e, "updateDisciplineLock");
    }
};

// Met à jour les remarques du TRMD
export const updateTrmdRemark = async (disciplineKey: string, remark: string) => {
    try {
        const fieldPath = `trmdRemarks.${disciplineKey}`;
        await updateDoc(docRef, {
            [fieldPath]: remark
        });
    } catch (e: any) {
        try {
             const updateObj: any = { trmdRemarks: { [disciplineKey]: remark } };
            await setDoc(docRef, updateObj, { merge: true });
        } catch (e2: any) {
            handleWriteError(e2, "updateTrmdRemark");
        }
    }
};

// --- Authentification ---

export const login = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
};

export const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
        prompt: 'select_account'
    });
    await signInWithPopup(auth, provider);
};

export const loginAnonymous = async () => {
    // Si un utilisateur est déjà connecté (Admin ou autre), on le déconnecte d'abord
    try {
        if (auth.currentUser) {
            await signOut(auth);
        }
    } catch (e: any) {
        // Safe logging only
        console.warn("Erreur mineure lors de la déconnexion préalable:", e.message);
    }
    // Cette étape nécessite que "Anonymous" soit activé dans la console Firebase
    await signInAnonymously(auth);
};

export const logout = async () => {
    await signOut(auth);
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
    return onAuthStateChanged(auth, callback);
};
