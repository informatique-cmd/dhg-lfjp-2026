import { initializeApp, FirebaseApp } from "firebase/app";
import {
  getFirestore,
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  Firestore,
  DocumentReference
} from "firebase/firestore";
import {
  getAuth,
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
  Auth
} from "firebase/auth";
import { VentilationAllocation, Discipline, TeacherAssignmentDetail } from "./types";
import { INITIAL_DISCIPLINES, INITIAL_MATIERES, CLASSES, MOCK_TEACHERS } from "./constants";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || ""
};

const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
export let auth: Auth | null = null;

const DOC_PATH = "dhg/lfjp_2026";
let docRef: DocumentReference | null = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
    docRef = doc(db, DOC_PATH);
  } catch (err) {
    console.warn("Firebase initialization failed, falling back to local mode:", err);
  }
}

export interface LocalUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  isAnonymous: boolean;
}

export type User = FirebaseUser | LocalUser;

// --- Local Fallback Store (when Firebase env vars are not configured) ---
const LOCAL_STORAGE_DATA_KEY = "dhg_lfjp_2026_local_data";
const LOCAL_STORAGE_AUTH_KEY = "dhg_lfjp_2026_local_auth";

const getInitialLocalData = () => ({
  disciplines: INITIAL_DISCIPLINES,
  matieres: INITIAL_MATIERES,
  classes: CLASSES,
  teachers: MOCK_TEACHERS,
  ventilationData: {} as Record<string, any>,
  assignments: {} as Record<string, any>,
  trmdRemarks: {} as Record<string, string>,
});

let localDataCache: any = (() => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DATA_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return getInitialLocalData();
})();

let localAuthUser: LocalUser | null = (() => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_AUTH_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return null;
})();

const dataListeners = new Set<(data: any) => void>();
const authListeners = new Set<(user: User | null) => void>();

const persistLocalData = (nextData: any) => {
  localDataCache = nextData;
  try {
    localStorage.setItem(LOCAL_STORAGE_DATA_KEY, JSON.stringify(nextData));
  } catch {
    // ignore storage errors
  }
  dataListeners.forEach((cb) => cb({ ...localDataCache }));
};

const notifyLocalAuth = (u: LocalUser | null) => {
  localAuthUser = u;
  try {
    if (u) localStorage.setItem(LOCAL_STORAGE_AUTH_KEY, JSON.stringify(u));
    else localStorage.removeItem(LOCAL_STORAGE_AUTH_KEY);
  } catch {
    // ignore storage errors
  }
  authListeners.forEach((cb) => cb(u));
};

const handleWriteError = (error: any, context: string) => {
  console.error(`Erreur ${context}:`, error?.code || "NoCode", error?.message || "NoMessage");
};

// --- Fonctions de Données (Firestore Temps Réel + Fallback Local) ---

export const subscribeToData = (callback: (data: any) => void) => {
  if (!isFirebaseConfigured || !docRef) {
    dataListeners.add(callback);
    Promise.resolve().then(() => callback({ ...localDataCache }));
    return () => {
      dataListeners.delete(callback);
    };
  }

  const unsubscribe = onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        callback(docSnap.data());
      } else {
        callback(null);
      }
    },
    (error) => {
      console.error("Erreur d'abonnement Firestore:", error.code, error.message);
      callback({ ...localDataCache });
    }
  );

  return unsubscribe;
};

export const saveGlobalState = async (data: any) => {
  if (!isFirebaseConfigured || !docRef) {
    persistLocalData({ ...localDataCache, ...data });
    return;
  }
  try {
    await setDoc(docRef, data, { merge: true });
  } catch (e: any) {
    handleWriteError(e, "saveGlobalState");
    throw e;
  }
};

export const updateVentilationCell = async (
  classId: string,
  matiereId: string,
  allocation: VentilationAllocation
) => {
  if (!isFirebaseConfigured || !docRef) {
    const next = { ...localDataCache };
    next.ventilationData = { ...(next.ventilationData || {}) };
    next.ventilationData[classId] = { ...(next.ventilationData[classId] || {}), [matiereId]: allocation };
    persistLocalData(next);
    return;
  }
  try {
    const fieldPath = `ventilationData.${classId}.${matiereId}`;
    await updateDoc(docRef, { [fieldPath]: allocation });
  } catch {
    try {
      const updateObj: any = { ventilationData: { [classId]: { [matiereId]: allocation } } };
      await setDoc(docRef, updateObj, { merge: true });
    } catch (e2: any) {
      handleWriteError(e2, "updateVentilationCell");
    }
  }
};

export const updateBulkVentilation = async (
  updates: { classId: string; matiereId: string; values: VentilationAllocation }[]
) => {
  if (updates.length === 0) return;

  if (!isFirebaseConfigured || !docRef) {
    const next = { ...localDataCache };
    next.ventilationData = { ...(next.ventilationData || {}) };
    updates.forEach((u) => {
      next.ventilationData[u.classId] = {
        ...(next.ventilationData[u.classId] || {}),
        [u.matiereId]: u.values
      };
    });
    persistLocalData(next);
    return;
  }

  try {
    const updatePayload: Record<string, any> = {};
    updates.forEach((u) => {
      updatePayload[`ventilationData.${u.classId}.${u.matiereId}`] = u.values;
    });
    await updateDoc(docRef, updatePayload);
  } catch {
    try {
      const deepObj: any = { ventilationData: {} };
      updates.forEach((u) => {
        if (!deepObj.ventilationData[u.classId]) deepObj.ventilationData[u.classId] = {};
        deepObj.ventilationData[u.classId][u.matiereId] = u.values;
      });
      await setDoc(docRef, deepObj, { merge: true });
    } catch (e2: any) {
      handleWriteError(e2, "updateBulkVentilation");
    }
  }
};

export const updateTeacherAssignment = async (
  teacherId: string,
  classId: string,
  matiereId: string,
  type: keyof TeacherAssignmentDetail,
  hours: number
) => {
  if (!isFirebaseConfigured || !docRef) {
    const next = { ...localDataCache };
    const assignments = { ...(next.assignments || {}) };
    const tData = { ...(assignments[teacherId] || {}) };
    const cData = { ...(tData[classId] || {}) };
    const mData = { whole: 0, split: 0, ap: 0, ...(cData[matiereId] || {}), [type]: hours };
    cData[matiereId] = mData;
    tData[classId] = cData;
    assignments[teacherId] = tData;
    next.assignments = assignments;
    persistLocalData(next);
    return;
  }

  try {
    const fieldPath = `assignments.${teacherId}.${classId}.${matiereId}.${type}`;
    await updateDoc(docRef, { [fieldPath]: hours });
  } catch {
    try {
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

export const updateTeachersList = async (teachers: any[]) => {
  if (!isFirebaseConfigured || !docRef) {
    persistLocalData({ ...localDataCache, teachers });
    return;
  }
  try {
    await updateDoc(docRef, { teachers });
  } catch {
    try {
      await setDoc(docRef, { teachers }, { merge: true });
    } catch (e2: any) {
      handleWriteError(e2, "updateTeachersList");
    }
  }
};

export const updateStructureData = async (
  field: "disciplines" | "matieres" | "classes",
  fieldData: any[]
) => {
  if (!isFirebaseConfigured || !docRef) {
    persistLocalData({ ...localDataCache, [field]: fieldData });
    return;
  }
  try {
    await updateDoc(docRef, { [field]: fieldData });
  } catch {
    try {
      await setDoc(docRef, { [field]: fieldData }, { merge: true });
    } catch (e2: any) {
      handleWriteError(e2, "updateStructureData");
    }
  }
};

export const updateDisciplineLock = async (
  disciplineKey: string,
  isLocked: boolean,
  currentDisciplines: Discipline[]
) => {
  const updatedDisciplines = currentDisciplines.map((d) =>
    d.key === disciplineKey ? { ...d, isLocked } : d
  );
  if (!isFirebaseConfigured || !docRef) {
    persistLocalData({ ...localDataCache, disciplines: updatedDisciplines });
    return;
  }
  try {
    await updateDoc(docRef, { disciplines: updatedDisciplines });
  } catch (e: any) {
    handleWriteError(e, "updateDisciplineLock");
  }
};

export const updateTrmdRemark = async (disciplineKey: string, remark: string) => {
  if (!isFirebaseConfigured || !docRef) {
    const next = { ...localDataCache };
    next.trmdRemarks = { ...(next.trmdRemarks || {}), [disciplineKey]: remark };
    persistLocalData(next);
    return;
  }
  try {
    const fieldPath = `trmdRemarks.${disciplineKey}`;
    await updateDoc(docRef, { [fieldPath]: remark });
  } catch {
    try {
      const updateObj: any = { trmdRemarks: { [disciplineKey]: remark } };
      await setDoc(docRef, updateObj, { merge: true });
    } catch (e2: any) {
      handleWriteError(e2, "updateTrmdRemark");
    }
  }
};

// --- Authentification ---

export const isUsingLocalFallback = () => !isFirebaseConfigured;

export const login = async (email: string, pass: string) => {
  if (!isFirebaseConfigured || !auth) {
    if (!email.trim() || !pass.trim()) {
      throw new Error("Veuillez saisir un email et un mot de passe.");
    }
    notifyLocalAuth({
      uid: "local-admin",
      email,
      displayName: email.split("@")[0],
      isAnonymous: false
    });
    return;
  }
  await signInWithEmailAndPassword(auth, email, pass);
};

export const loginWithGoogle = async () => {
  if (!isFirebaseConfigured || !auth) {
    notifyLocalAuth({
      uid: "local-admin-google",
      email: "direction@lfjp.local",
      displayName: "Direction LFJP",
      isAnonymous: false
    });
    return;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
};

export const loginAnonymous = async () => {
  if (!isFirebaseConfigured || !auth) {
    notifyLocalAuth({
      uid: "local-teacher-anon",
      email: null,
      displayName: "Enseignant",
      isAnonymous: true
    });
    return;
  }
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch (e: any) {
    console.warn("Erreur mineure lors de la déconnexion préalable:", e.message);
  }
  await signInAnonymously(auth);
};

export const logout = async () => {
  if (!isFirebaseConfigured || !auth) {
    notifyLocalAuth(null);
    return;
  }
  await signOut(auth);
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
  if (!isFirebaseConfigured || !auth) {
    authListeners.add(callback);
    Promise.resolve().then(() => callback(localAuthUser));
    return () => {
      authListeners.delete(callback);
    };
  }
  return onAuthStateChanged(auth, callback);
};
