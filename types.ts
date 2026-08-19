

export enum DisciplineKey {
  LETTRES_MODERNES = 'LETTRES_MODERNES',
  PHILOSOPHIE = 'PHILOSOPHIE',
  ANGLAIS = 'ANGLAIS',
  ESPAGNOL = 'ESPAGNOL',
  HISTOIRE_GEOGRAPHIE = 'HISTOIRE_GEOGRAPHIE',
  MATHEMATIQUES = 'MATHEMATIQUES',
  TECHNOLOGIE = 'TECHNOLOGIE',
  SPC = 'SPC', // Sciences Physiques et Chimiques
  SVT = 'SVT',
  MUSIQUE = 'MUSIQUE',
  ARTS_PLASTIQUES = 'ARTS_PLASTIQUES',
  EPS = 'EPS',
  SES = 'SES',
  DOCUMENTATION = 'DOCUMENTATION',
}

export interface Discipline {
  key: string;
  label: string;
  color: string; // Tailwind classes string
  apLabel?: string; // Customizable label for AP column
  apSplit?: boolean; // If true, 1h AP = 2h Prof. If false, 1h AP = 1h Prof.
  pinCode?: string; // Password for Teacher Login
  isLocked?: boolean; // If true, teachers cannot modify assignments
}

export interface Matiere {
  id: string;
  label: string;
  disciplineKey: string;
  levels?: string[]; // List of allowed levels (e.g., ['6EME', '5EME']). If undefined/empty, allowed for all.
  officialHours?: Record<string, number>; // Map of Level -> Official Hours (B.O.)
  hasSplit?: boolean; // Whether to show the Split/Dedoubled column (default: true)
  hasAp?: boolean; // Whether to show the AP column (default: true)
}

export interface Classe {
  id: string;
  label: string;
  level: string; // 6eme, 5eme, 2nde, etc.
}

export interface VentilationAllocation {
  whole: number; // Classe entière
  split: number; // Dédoublé
  ap: number; // AP (Personalized Assistance)
  manualProf?: number; // Override for calculated prof hours (useful for shared groups/mutualisation)
  groupId?: string; // ID used to group multiple allocations together (Mutualisation)
}

export interface VentilationData {
  [classId: string]: {
    [matiereId: string]: VentilationAllocation;
  };
}

export interface TeacherDisciplineAllocation {
  disciplineKey: string;
  postHours: number; // The portion of the contract allocated to this discipline (for TRMD Postes)
}

export interface Teacher {
  id: string;
  civility: string; // 'M.' | 'Mme'
  lastName: string;
  firstName: string;
  contractHours: number; // Total contract hours (sum of postHours usually, but can differ if under/over)
  disciplines: TeacherDisciplineAllocation[]; // List of disciplines taught
}

export interface TeacherAssignmentDetail {
  whole: number;
  split: number;
  ap: number;
}

export interface TeacherAssignment {
  [teacherId: string]: {
    [classId: string]: {
      [matiereId: string]: TeacherAssignmentDetail; // Detailed assignment
    };
  };
}

export interface PostesData {
  [disciplineKey: string]: number; // Total hours available from postes (Postes * Obligation + HSA fixes)
}

export interface TrmdRemarks {
  [disciplineKey: string]: string;
}
