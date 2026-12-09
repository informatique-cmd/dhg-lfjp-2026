import { initializeApp, FirebaseApp } from "firebase/app";
import {
  getFirestore,
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  Firestore,
  DocumentReference,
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
  Auth,
} from "firebase/auth";
import { VentilationAllocation, Discipline, TeacherAssignmentDetail, Matiere, Classe } from "./types";
import { INITIAL_DISCIPLINES, INITIAL_MATIERES, CLASSES, MOCK_TEACHERS } from "./constants";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "",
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
  role?: string;
}

export type User = FirebaseUser | LocalUser;

export interface AdminAuthStatus {
  configured: boolean;
  hasClaimedPassword: boolean;
  adminEmail: string;
  githubConfigured: boolean;
}

interface StoredAuthSession {
  email: string;
  role: "proviseur";
  connected: true;
}

const AUTH_SESSION_STORAGE_KEY = "dhg_auth_session";
const LOCAL_STORAGE_DATA_KEY = "dhg_lfjp_2026_local_data";

const loadStoredAuthSession = (): LocalUser | null => {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (parsed && parsed.connected === true && typeof parsed.email === "string" && parsed.email.trim()) {
      return {
        uid: "server-admin",
        email: parsed.email.trim().toLowerCase(),
        displayName: "Proviseur",
        isAnonymous: false,
        role: parsed.role || "proviseur",
      };
    }
  } catch {
    // ignore storage read errors
  }
  return null;
};

const saveStoredAuthSession = (email: string) => {
  try {
    const payload: StoredAuthSession = {
      email: email.trim().toLowerCase(),
      role: "proviseur",
      connected: true,
    };
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage write errors
  }
};

const clearStoredAuthSession = () => {
  try {
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // ignore storage remove errors
  }
};

// --- In-memory Auth Token (never stored in localStorage/sessionStorage) ---
let serverAdminToken: string | null = null;
let memoryAuthUser: LocalUser | null = loadStoredAuthSession();
let firebaseAuthUser: FirebaseUser | null = null;
let hasCheckedServerSession = false;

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

let hasHydratedStaticState = false;

const dataListeners = new Set<(data: any) => void>();
const authListeners = new Set<(user: User | null) => void>();

const getCurrentEffectiveUser = (): User | null => {
  return memoryAuthUser || firebaseAuthUser;
};

const emitAuthChange = () => {
  const effective = getCurrentEffectiveUser();
  authListeners.forEach((cb) => cb(effective));
};

const persistLocalData = (nextData: any, isDirtyEdit = true) => {
  localDataCache = {
    ...nextData,
    updatedAt: isDirtyEdit ? new Date().toISOString() : nextData.updatedAt,
    _dirty: isDirtyEdit,
  };
  try {
    localStorage.setItem(LOCAL_STORAGE_DATA_KEY, JSON.stringify(localDataCache));
  } catch {
    // ignore storage errors
  }
  dataListeners.forEach((cb) => cb({ ...localDataCache }));
};

const handleWriteError = (error: any, context: string) => {
  console.error(`Erreur ${context}:`, error?.code || "NoCode", error?.message || "NoMessage");
};

const fetchRemotePublishedState = async (): Promise<any | null> => {
  const repo = (import.meta.env.VITE_GITHUB_REPO || "informatique-cmd/dhg-lfjp-2026").trim();
  const branch = (import.meta.env.VITE_GITHUB_BRANCH || "main").trim();
  const cacheBuster = Date.now();

  const sources: { url: string; headers: Record<string, string> }[] = [
    {
      url: `/api/dhg-state?t=${cacheBuster}`,
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    },
    {
      url: `https://api.github.com/repos/${repo}/contents/public/dhg-state.json?ref=${encodeURIComponent(
        branch
      )}&t=${cacheBuster}`,
      headers: {
        Accept: "application/vnd.github.raw+json",
        "Cache-Control": "no-cache",
      },
    },
    {
      url: `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(
        branch
      )}/public/dhg-state.json?t=${cacheBuster}`,
      headers: { "Cache-Control": "no-cache" },
    },
    {
      url: `/dhg-state.json?t=${cacheBuster}`,
      headers: { "Cache-Control": "no-cache" },
    },
  ];

  for (const source of sources) {
    try {
      const res = await fetch(source.url, {
        cache: "no-store",
        headers: source.headers,
      });
      if (!res.ok) continue;
      const text = await res.text();
      if (!text || text.trim().startsWith("<")) continue;
      const data = JSON.parse(text);
      if (data && typeof data === "object" && Array.isArray(data.disciplines)) {
        return data;
      }
    } catch {
      // try next source
    }
  }
  return null;
};

const parseIsoTime = (iso: unknown): number => {
  if (typeof iso !== "string") return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
};

// --- Fonctions de Données (Firestore Temps Réel + Synchronisation GitHub) ---

export const subscribeToData = (callback: (data: any) => void) => {
  if (!isFirebaseConfigured || !docRef) {
    dataListeners.add(callback);
    Promise.resolve().then(async () => {
      if (!hasHydratedStaticState) {
        hasHydratedStaticState = true;
        const remoteData = await fetchRemotePublishedState();
        if (remoteData) {
          const remoteTime = parseIsoTime(remoteData.updatedAt);
          const localTime = parseIsoTime(localDataCache?.updatedAt);
          const isLocalDirty = Boolean(localDataCache?._dirty);

          if (!isLocalDirty || remoteTime > localTime || localTime === 0) {
            localDataCache = {
              ...getInitialLocalData(),
              ...remoteData,
              _dirty: false,
            };
            try {
              localStorage.setItem(LOCAL_STORAGE_DATA_KEY, JSON.stringify(localDataCache));
            } catch {
              // ignore storage errors
            }
          }
        }
      }
      callback({ ...localDataCache });
    });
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
    persistLocalData({ ...localDataCache, ...data }, true);
    return;
  }
  try {
    await setDoc(docRef, data, { merge: true });
  } catch (e: any) {
    handleWriteError(e, "saveGlobalState");
    throw e;
  }
};

export const saveAndDeployToGitHub = async (
  data: any
): Promise<{ savedToGitHub: boolean; message: string }> => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (serverAdminToken) {
    headers.Authorization = `Bearer ${serverAdminToken}`;
  }

  let res: Response;
  try {
    res = await fetch("/api/save-github", {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(data),
    });
  } catch (err: any) {
    throw new Error(
      `Erreur réseau lors de la connexion au serveur de sauvegarde : ${err?.message || "inconnue"}`
    );
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      body?.message || body?.error || `Erreur lors de l'enregistrement sur le serveur (HTTP ${res.status}).`
    );
  }

  if (!body?.savedToGitHub) {
    return {
      savedToGitHub: false,
      message:
        body?.message ||
        body?.error ||
        "Échec de l'enregistrement sur GitHub : réponse invalide du serveur.",
    };
  }

  if (!isFirebaseConfigured || !docRef) {
    persistLocalData(
      {
        ...localDataCache,
        ...data,
        updatedAt: body?.updatedAt || new Date().toISOString(),
      },
      false
    );
  }

  return {
    savedToGitHub: true,
    message:
      body?.message ||
      "Données enregistrées et poussées sur GitHub — déploiement Vercel déclenché.",
  };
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
        [u.matiereId]: u.values,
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
              [matiereId]: { [type]: hours },
            },
          },
        },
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

export const updateStructureBatch = async (structure: {
  disciplines: Discipline[];
  matieres: Matiere[];
  classes: Classe[];
}) => {
  if (!isFirebaseConfigured || !docRef) {
    persistLocalData({
      ...localDataCache,
      disciplines: structure.disciplines,
      matieres: structure.matieres,
      classes: structure.classes,
    });
    return;
  }
  try {
    await updateDoc(docRef, structure);
  } catch {
    try {
      await setDoc(docRef, structure, { merge: true });
    } catch (e2: any) {
      handleWriteError(e2, "updateStructureBatch");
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

export const fetchAdminAuthStatus = async (): Promise<AdminAuthStatus> => {
  const res = await fetch("/api/auth/status", { cache: "no-store" });
  const contentType = res.headers.get("content-type") || "";
  if (!res.ok || !contentType.includes("application/json")) {
    throw new Error(
      `API d'authentification indisponible (HTTP ${res.status}). Vérifiez que les routes /api sont bien déployées.`
    );
  }
  return res.json();
};

export const setupAdminAccount = async (email: string, password: string) => {
  const res = await fetch("/api/auth/setup", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(data?.error || `Impossible d'initialiser le compte (HTTP ${res.status}).`);
  }
  const resolvedEmail = (data.email || email).trim().toLowerCase();
  serverAdminToken = data.token;
  memoryAuthUser = {
    uid: "server-admin",
    email: resolvedEmail,
    displayName: "Proviseur",
    isAnonymous: false,
    role: "proviseur",
  };
  saveStoredAuthSession(resolvedEmail);
  emitAuthChange();
};

export const login = async (email: string, pass: string) => {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: JSON.stringify({ email, password: pass }),
  });

  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");

  if (res.ok && isJson) {
    const data = await res.json();
    const resolvedEmail = (data.email || email).trim().toLowerCase();
    serverAdminToken = data.token;
    memoryAuthUser = {
      uid: "server-admin",
      email: resolvedEmail,
      displayName: "Proviseur",
      isAnonymous: false,
      role: "proviseur",
    };
    saveStoredAuthSession(resolvedEmail);
    emitAuthChange();
    return;
  }

  const errData = isJson ? await res.json().catch(() => ({})) : {};

  if (isFirebaseConfigured && auth) {
    await signInWithEmailAndPassword(auth, email, pass);
    return;
  }

  if (!isJson || res.status === 404 || res.status >= 500) {
    throw new Error(
      errData?.error ||
        `Service de connexion serveur inaccessible (HTTP ${res.status}). Poussez le code à jour sur GitHub et redéployez Vercel.`
    );
  }

  throw new Error(errData?.error || "Email ou mot de passe incorrect.");
};

export const loginWithGoogle = async () => {
  if (!isFirebaseConfigured || !auth) {
    throw new Error("La connexion Google nécessite la configuration Firebase.");
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
};

export const loginAnonymous = async () => {
  serverAdminToken = null;
  if (!isFirebaseConfigured || !auth) {
    memoryAuthUser = {
      uid: "local-teacher-anon",
      email: null,
      displayName: "Enseignant",
      isAnonymous: true,
    };
    emitAuthChange();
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
  serverAdminToken = null;
  memoryAuthUser = null;
  clearStoredAuthSession();
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
  } catch {
    // non-fatal if offline
  }
  if (isFirebaseConfigured && auth && auth.currentUser) {
    await signOut(auth);
  }
  emitAuthChange();
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
  authListeners.add(callback);

  if (!memoryAuthUser) {
    memoryAuthUser = loadStoredAuthSession();
  }
  Promise.resolve().then(() => callback(getCurrentEffectiveUser()));

  if (!hasCheckedServerSession) {
    hasCheckedServerSession = true;
    fetch("/api/auth/session", {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((sessionData) => {
        if (sessionData?.authenticated && typeof sessionData.email === "string") {
          const email = sessionData.email.trim().toLowerCase();
          if (!memoryAuthUser || memoryAuthUser.isAnonymous) {
            memoryAuthUser = {
              uid: "server-admin",
              email,
              displayName: "Proviseur",
              isAnonymous: false,
              role: "proviseur",
            };
          }
          saveStoredAuthSession(email);
          emitAuthChange();
        }
      })
      .catch(() => {
        // Never reset persisted UI session on transient network failure
      });
  }

  let unsubFirebase = () => {};
  if (isFirebaseConfigured && auth) {
    unsubFirebase = onAuthStateChanged(auth, (u) => {
      firebaseAuthUser = u;
      emitAuthChange();
    });
  }

  return () => {
    authListeners.delete(callback);
    unsubFirebase();
  };
};
