

import { Discipline, DisciplineKey, Matiere, Classe, Teacher } from './types';

export const INITIAL_DISCIPLINES: Discipline[] = [
  { key: DisciplineKey.LETTRES_MODERNES, label: 'LETTRES MODERNES', color: 'bg-yellow-100 border-yellow-300', apLabel: 'AP', apSplit: true },
  { key: DisciplineKey.PHILOSOPHIE, label: 'PHILOSOPHIE', color: 'bg-amber-100 border-amber-300', apLabel: 'AP', apSplit: false },
  { key: DisciplineKey.ANGLAIS, label: 'ANGLAIS', color: 'bg-blue-100 border-blue-300', apLabel: 'AP', apSplit: true },
  { key: DisciplineKey.ESPAGNOL, label: 'ESPAGNOL', color: 'bg-orange-100 border-orange-300', apLabel: 'AP', apSplit: true },
  { key: DisciplineKey.HISTOIRE_GEOGRAPHIE, label: 'HISTOIRE GEOGRAPHIE', color: 'bg-green-100 border-green-300', apLabel: 'AP', apSplit: false },
  { key: DisciplineKey.MATHEMATIQUES, label: 'MATHEMATIQUES', color: 'bg-red-100 border-red-300', apLabel: 'AP', apSplit: true },
  { key: DisciplineKey.TECHNOLOGIE, label: 'TECHNOLOGIE', color: 'bg-gray-100 border-gray-300', apLabel: 'AP', apSplit: false },
  { key: DisciplineKey.SPC, label: 'SC. PHYSIQUES & CHIMIE', color: 'bg-purple-100 border-purple-300', apLabel: 'AP', apSplit: true },
  { key: DisciplineKey.SVT, label: 'SVT', color: 'bg-emerald-100 border-emerald-300', apLabel: 'AP', apSplit: true },
  { key: DisciplineKey.MUSIQUE, label: 'EDUCATION MUSICALE', color: 'bg-pink-100 border-pink-300', apLabel: 'CHORALE', apSplit: false },
  { key: DisciplineKey.ARTS_PLASTIQUES, label: 'ARTS PLASTIQUES', color: 'bg-rose-100 border-rose-300', apLabel: 'AP', apSplit: false },
  { key: DisciplineKey.EPS, label: 'EPS', color: 'bg-teal-100 border-teal-300', apLabel: 'AS', apSplit: false },
  { key: DisciplineKey.SES, label: 'SES', color: 'bg-indigo-100 border-indigo-300', apLabel: 'AP', apSplit: false },
  { key: DisciplineKey.DOCUMENTATION, label: 'DOCUMENTATION', color: 'bg-slate-200 border-slate-400', apLabel: 'AP', apSplit: false },
];

const COLLEGE_LEVELS = ['6EME', '5EME', '4EME', '3EME'];
const LYCEE_LEVELS = ['2NDE', '1ERE', 'TERM'];

export const INITIAL_MATIERES: Matiere[] = [
  { 
    id: 'lettres', 
    label: 'LETTRES MODERNES', 
    disciplineKey: DisciplineKey.LETTRES_MODERNES, 
    levels: [...COLLEGE_LEVELS, '2NDE', '1ERE'],
    officialHours: { '6EME': 4.5, '5EME': 4.5, '4EME': 4.5, '3EME': 4, '2NDE': 4, '1ERE': 4 } 
  },
  { id: 'philo', label: 'PHILOSOPHIE', disciplineKey: DisciplineKey.PHILOSOPHIE, levels: ['TERM'], officialHours: { 'TERM': 4 } },
  { 
    id: 'anglais', 
    label: 'ANGLAIS', 
    disciplineKey: DisciplineKey.ANGLAIS,
    officialHours: { '6EME': 4, '5EME': 3, '4EME': 3, '3EME': 3, '2NDE': 3, '1ERE': 2.5, 'TERM': 2 }
  },
  { id: 'llce_amc', label: 'LLCE AMC', disciplineKey: DisciplineKey.ANGLAIS, levels: ['1ERE', 'TERM'], officialHours: { '1ERE': 4, 'TERM': 6 } },
  { 
    id: 'espagnol', 
    label: 'ESPAGNOL', 
    disciplineKey: DisciplineKey.ESPAGNOL, 
    levels: ['5EME', '4EME', '3EME', '2NDE', '1ERE', 'TERM'],
    officialHours: { '5EME': 2.5, '4EME': 2.5, '3EME': 2.5, '2NDE': 2.5, '1ERE': 2, 'TERM': 2 }
  },
  { 
    id: 'hist_geo', 
    label: 'HISTOIRE GEOGRAPHIE', 
    disciplineKey: DisciplineKey.HISTOIRE_GEOGRAPHIE,
    officialHours: { '6EME': 3, '5EME': 3, '4EME': 3, '3EME': 3.5, '2NDE': 3, '1ERE': 3, 'TERM': 3 }
  },
  { id: 'hggsp', label: 'HGGSP', disciplineKey: DisciplineKey.HISTOIRE_GEOGRAPHIE, levels: ['1ERE', 'TERM'], officialHours: { '1ERE': 4, 'TERM': 6 } },
  { 
    id: 'maths', 
    label: 'MATHEMATIQUES', 
    disciplineKey: DisciplineKey.MATHEMATIQUES, 
    levels: ['6EME', '5EME', '4EME', '3EME', '2NDE'],
    officialHours: { '6EME': 4.5, '5EME': 3.5, '4EME': 3.5, '3EME': 3.5, '2NDE': 4 }
  },
  { id: 'spe_maths', label: 'SPE MATHS', disciplineKey: DisciplineKey.MATHEMATIQUES, levels: ['1ERE', 'TERM'], officialHours: { '1ERE': 4, 'TERM': 6 } },
  { id: 'maths_co', label: 'MATHS CO', disciplineKey: DisciplineKey.MATHEMATIQUES, levels: ['1ERE', 'TERM'], officialHours: { '1ERE': 1.5, 'TERM': 3 } },
  { id: 'maths_ex', label: 'MATHS EX', disciplineKey: DisciplineKey.MATHEMATIQUES, levels: ['TERM'], officialHours: { 'TERM': 3 } },
  { 
    id: 'techno', 
    label: 'TECHNOLOGIE', 
    disciplineKey: DisciplineKey.TECHNOLOGIE, 
    levels: COLLEGE_LEVELS,
    officialHours: { '6EME': 1.5, '5EME': 1.5, '4EME': 1.5, '3EME': 1.5 }
  },
  { 
    id: 'spc', 
    label: 'SC. PHYSIQUES & CHIMIE', 
    disciplineKey: DisciplineKey.SPC,
    officialHours: { '6EME': 1, '5EME': 1.5, '4EME': 1.5, '3EME': 1.5, '2NDE': 3, '1ERE': 2, 'TERM': 2 } // 6eme is roughly Science Tech
  }, 
  { id: 'spe_pc', label: 'SPE PH-CH', disciplineKey: DisciplineKey.SPC, levels: ['1ERE', 'TERM'], officialHours: { '1ERE': 4, 'TERM': 6 } },
  { 
    id: 'svt', 
    label: 'SVT', 
    disciplineKey: DisciplineKey.SVT,
    officialHours: { '6EME': 1.5, '5EME': 1.5, '4EME': 1.5, '3EME': 1.5, '2NDE': 1.5, '1ERE': 2, 'TERM': 2 }
  },
  { id: 'spe_svt', label: 'SPE SVT', disciplineKey: DisciplineKey.SVT, levels: ['1ERE', 'TERM'], officialHours: { '1ERE': 4, 'TERM': 6 } },
  { 
    id: 'musique', 
    label: 'EDUCATION MUSICALE', 
    disciplineKey: DisciplineKey.MUSIQUE, 
    levels: COLLEGE_LEVELS,
    officialHours: { '6EME': 1, '5EME': 1, '4EME': 1, '3EME': 1 }
  }, 
  { 
    id: 'arts', 
    label: 'ARTS PLASTIQUES', 
    disciplineKey: DisciplineKey.ARTS_PLASTIQUES, 
    levels: COLLEGE_LEVELS,
    officialHours: { '6EME': 1, '5EME': 1, '4EME': 1, '3EME': 1 }
  }, 
  { 
    id: 'eps', 
    label: 'EPS', 
    disciplineKey: DisciplineKey.EPS,
    officialHours: { '6EME': 4, '5EME': 3, '4EME': 3, '3EME': 3, '2NDE': 2, '1ERE': 2, 'TERM': 2 }
  },
  { id: 'ses', label: 'SES', disciplineKey: DisciplineKey.SES, levels: LYCEE_LEVELS, officialHours: { '2NDE': 1.5, '1ERE': 4, 'TERM': 6 } },
];

export const CLASSES: Classe[] = [
  { id: '6eme1', label: '6EME 1', level: '6EME' },
  { id: '6eme2', label: '6EME 2', level: '6EME' },
  { id: '5eme1', label: '5EME 1', level: '5EME' },
  { id: '5eme2', label: '5EME 2', level: '5EME' },
  { id: '4eme1', label: '4EME 1', level: '4EME' },
  { id: '4eme2', label: '4EME 2', level: '4EME' },
  { id: '3eme1', label: '3EME 1', level: '3EME' },
  { id: '3eme2', label: '3EME 2', level: '3EME' },
  { id: '2nde1', label: '2NDE 1', level: '2NDE' },
  { id: '2nde2', label: '2NDE 2', level: '2NDE' },
  { id: '1ere1', label: '1ERE 1', level: '1ERE' },
  { id: '1ere2', label: '1ERE 2', level: '1ERE' },
  { id: 'term1', label: 'TERM 1', level: 'TERM' },
  { id: 'term2', label: 'TERM 2', level: 'TERM' },
  { id: 'ateliers', label: 'ATELIERS / CLUBS', level: 'ATELIER' },
];

export const MOCK_TEACHERS: Teacher[] = [
  { id: 't_ane', civility: 'M.', lastName: 'ANE', firstName: 'Alassane', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.HISTOIRE_GEOGRAPHIE, postHours: 20 }] },
  { id: 't_baritou', civility: 'M.', lastName: 'BARITOU', firstName: 'Olivier', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.LETTRES_MODERNES, postHours: 20 }] },
  { id: 't_bossu', civility: 'Mme', lastName: 'BOSSU', firstName: 'Claire', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.HISTOIRE_GEOGRAPHIE, postHours: 20 }] },
  { id: 't_capel', civility: 'Mme', lastName: 'CAPEL', firstName: 'Eve', contractHours: 8, disciplines: [{ disciplineKey: DisciplineKey.ARTS_PLASTIQUES, postHours: 8 }] },
  { id: 't_chabert', civility: 'Mme', lastName: 'CHABERT', firstName: 'Karine', contractHours: 15, disciplines: [{ disciplineKey: DisciplineKey.MATHEMATIQUES, postHours: 15 }] },
  { id: 't_david', civility: 'M.', lastName: 'DAVID', firstName: 'Vincent', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.SVT, postHours: 20 }] },
  { id: 't_diadio', civility: 'Mme', lastName: 'DIADIO', firstName: 'Ira', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.DOCUMENTATION, postHours: 20 }] },
  { id: 't_diandy', civility: 'M.', lastName: 'DIANDY', firstName: 'Antoine', contractHours: 8, disciplines: [{ disciplineKey: DisciplineKey.MUSIQUE, postHours: 8 }] },
  { id: 't_drame', civility: 'Mme', lastName: 'DRAME', firstName: 'Claire', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.EPS, postHours: 20 }] },
  { id: 't_dufay', civility: 'Mme', lastName: 'DUFAY', firstName: 'Maguette', contractHours: 11.5, disciplines: [{ disciplineKey: DisciplineKey.MATHEMATIQUES, postHours: 11.5 }] },
  { id: 't_fall_b', civility: 'M.', lastName: 'FALL', firstName: 'Baba', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.SPC, postHours: 20 }] },
  { id: 't_fall_n', civility: 'Mme', lastName: 'FALL', firstName: 'Nafissatou', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.LETTRES_MODERNES, postHours: 20 }] },
  { id: 't_faye', civility: 'M.', lastName: 'FAYE', firstName: 'François', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.ANGLAIS, postHours: 20 }] },
  { id: 't_frayon', civility: 'M.', lastName: 'FRAYON', firstName: 'Antoine', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.TECHNOLOGIE, postHours: 20 }] },
  { id: 't_gibus', civility: 'Mme', lastName: 'GIBUS', firstName: 'Amandine', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.ESPAGNOL, postHours: 20 }] },
  { id: 't_gomis', civility: 'M.', lastName: 'GOMIS', firstName: 'Alain', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.PHILOSOPHIE, postHours: 20 }] },
  { id: 't_jait', civility: 'Mme', lastName: 'JAÏT', firstName: 'Layla', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.ANGLAIS, postHours: 20 }] },
  { id: 't_mboup', civility: 'Mme', lastName: 'MBOUP', firstName: 'Nathalie', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.SVT, postHours: 20 }] },
  { id: 't_michon', civility: 'Mme', lastName: 'MICHON GUILLAUME', firstName: 'Mathilde', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.HISTOIRE_GEOGRAPHIE, postHours: 20 }] },
  { id: 't_mourain', civility: 'Mme', lastName: 'MOURAIN DIOP', firstName: 'Fanelly', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.LETTRES_MODERNES, postHours: 20 }] },
  { id: 't_ndaw', civility: 'M.', lastName: 'NDAW', firstName: 'Adama', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.SPC, postHours: 20 }] },
  { id: 't_ndiaye', civility: 'M.', lastName: 'NDIAYE', firstName: 'Alassane', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.EPS, postHours: 20 }] },
  { id: 't_ndoye', civility: 'M.', lastName: 'NDOYE', firstName: 'Abdoulaye', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.MATHEMATIQUES, postHours: 20 }] },
  { id: 't_piaggio', civility: 'M.', lastName: 'PIAGGIO', firstName: 'Fernando', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.ESPAGNOL, postHours: 20 }] },
  { id: 't_porter', civility: 'Mme', lastName: 'PORTER', firstName: 'Elizabeth', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.ANGLAIS, postHours: 20 }] },
  { id: 't_servate', civility: 'M.', lastName: 'SERVATE', firstName: 'Samuel', contractHours: 10, disciplines: [{ disciplineKey: DisciplineKey.MATHEMATIQUES, postHours: 10 }] },
  { id: 't_thomas', civility: 'M.', lastName: 'THOMAS', firstName: 'Yvon', contractHours: 20, disciplines: [{ disciplineKey: DisciplineKey.HISTOIRE_GEOGRAPHIE, postHours: 20 }] },
];