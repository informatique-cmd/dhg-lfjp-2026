import { Classe, Discipline, Matiere, VentilationAllocation, VentilationData } from '../types';

export interface DisciplineColorOption {
  id: string;
  label: string;
  className: string;
  swatchClass: string;
}

export const DISCIPLINE_COLOR_PALETTE: DisciplineColorOption[] = [
  { id: 'yellow', label: 'Jaune pâle', className: 'bg-yellow-100 border-yellow-300', swatchClass: 'bg-yellow-200 border-yellow-400' },
  { id: 'amber', label: 'Ambre doux', className: 'bg-amber-100 border-amber-300', swatchClass: 'bg-amber-200 border-amber-400' },
  { id: 'blue', label: 'Bleu clair', className: 'bg-blue-100 border-blue-300', swatchClass: 'bg-blue-200 border-blue-400' },
  { id: 'orange', label: 'Pêche', className: 'bg-orange-100 border-orange-300', swatchClass: 'bg-orange-200 border-orange-400' },
  { id: 'green', label: 'Vert menthe', className: 'bg-green-100 border-green-300', swatchClass: 'bg-green-200 border-green-400' },
  { id: 'red', label: 'Corail doux', className: 'bg-red-100 border-red-300', swatchClass: 'bg-red-200 border-red-400' },
  { id: 'gray', label: 'Gris perle', className: 'bg-gray-100 border-gray-300', swatchClass: 'bg-gray-200 border-gray-400' },
  { id: 'purple', label: 'Lavande', className: 'bg-purple-100 border-purple-300', swatchClass: 'bg-purple-200 border-purple-400' },
  { id: 'emerald', label: 'Émeraude', className: 'bg-emerald-100 border-emerald-300', swatchClass: 'bg-emerald-200 border-emerald-400' },
  { id: 'pink', label: 'Rose poudré', className: 'bg-pink-100 border-pink-300', swatchClass: 'bg-pink-200 border-pink-400' },
  { id: 'rose', label: 'Framboise', className: 'bg-rose-100 border-rose-300', swatchClass: 'bg-rose-200 border-rose-400' },
  { id: 'teal', label: 'Turquoise', className: 'bg-teal-100 border-teal-300', swatchClass: 'bg-teal-200 border-teal-400' },
  { id: 'indigo', label: 'Indigo doux', className: 'bg-indigo-100 border-indigo-300', swatchClass: 'bg-indigo-200 border-indigo-400' },
  { id: 'slate', label: 'Ardoise bleutée', className: 'bg-slate-200 border-slate-400', swatchClass: 'bg-slate-300 border-slate-500' },
  { id: 'cyan', label: 'Cyan glacier', className: 'bg-cyan-100 border-cyan-300', swatchClass: 'bg-cyan-200 border-cyan-400' },
  { id: 'lime', label: 'Citron vert', className: 'bg-lime-100 border-lime-300', swatchClass: 'bg-lime-200 border-lime-400' },
  { id: 'sky', label: 'Bleu ciel', className: 'bg-sky-100 border-sky-300', swatchClass: 'bg-sky-200 border-sky-400' },
  { id: 'violet', label: 'Parme', className: 'bg-violet-100 border-violet-300', swatchClass: 'bg-violet-200 border-violet-400' },
  { id: 'fuchsia', label: 'Fuchsia tendre', className: 'bg-fuchsia-100 border-fuchsia-300', swatchClass: 'bg-fuchsia-200 border-fuchsia-400' },
  { id: 'stone', label: 'Sable chaud', className: 'bg-stone-200 border-stone-400', swatchClass: 'bg-stone-300 border-stone-500' },
];

const GENERIC_PLACEHOLDER_COLORS = new Set([
  '',
  'bg-white',
  'bg-slate-100 border-slate-300',
  'bg-slate-50 border-slate-200',
]);

export const pickNextDistinctDisciplineColor = (existingDisciplines: Discipline[]): string => {
  const used = new Set(
    existingDisciplines
      .map((d) => (d.color || '').trim())
      .filter((c) => c && !GENERIC_PLACEHOLDER_COLORS.has(c))
  );
  const available = DISCIPLINE_COLOR_PALETTE.find((opt) => !used.has(opt.className));
  if (available) return available.className;
  return DISCIPLINE_COLOR_PALETTE[existingDisciplines.length % DISCIPLINE_COLOR_PALETTE.length].className;
};

export const ensureDistinctDisciplineColors = (disciplines: Discipline[]): Discipline[] => {
  const used = new Set<string>();
  disciplines.forEach((d) => {
    const c = (d.color || '').trim();
    if (c && !GENERIC_PLACEHOLDER_COLORS.has(c)) {
      used.add(c);
    }
  });

  let fallbackIndex = 0;
  return disciplines.map((d) => {
    const c = (d.color || '').trim();
    if (c && !GENERIC_PLACEHOLDER_COLORS.has(c)) {
      return d;
    }
    const unused = DISCIPLINE_COLOR_PALETTE.find((opt) => !used.has(opt.className));
    const assigned = unused
      ? unused.className
      : DISCIPLINE_COLOR_PALETTE[fallbackIndex++ % DISCIPLINE_COLOR_PALETTE.length].className;
    used.add(assigned);
    return {
      ...d,
      color: assigned,
    };
  });
};

export const getUniqueLevels = (classes: Classe[]): string[] => {
  const seen = new Set<string>();
  const levels: string[] = [];
  classes.forEach((c) => {
    const lvl = (c.level || '').trim();
    if (lvl && !seen.has(lvl)) {
      seen.add(lvl);
      levels.push(lvl);
    }
  });
  return levels;
};

export const sortMatieresByDisciplines = (
  matieres: Matiere[],
  disciplines: Discipline[]
): Matiere[] => {
  const orderMap = new Map<string, number>();
  disciplines.forEach((d, idx) => {
    orderMap.set(d.key, idx);
  });

  return matieres
    .map((m, idx) => ({ m, idx }))
    .sort((a, b) => {
      const aOrder = orderMap.has(a.m.disciplineKey)
        ? (orderMap.get(a.m.disciplineKey) as number)
        : Number.MAX_SAFE_INTEGER;
      const bOrder = orderMap.has(b.m.disciplineKey)
        ? (orderMap.get(b.m.disciplineKey) as number)
        : Number.MAX_SAFE_INTEGER;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.idx - b.idx;
    })
    .map((item) => item.m);
};

export const getMatiereLevels = (matiere: Matiere): string[] | undefined => {
  if (Array.isArray(matiere.levels)) return matiere.levels;
  const legacyAllowed = (matiere as Matiere & { allowedLevels?: unknown }).allowedLevels;
  if (Array.isArray(legacyAllowed)) {
    return legacyAllowed.filter((item): item is string => typeof item === 'string');
  }
  return undefined;
};

export const isMatiereAllowedForClass = (matiere: Matiere, classe: Classe): boolean => {
  const configuredLevels = getMatiereLevels(matiere);
  if (configuredLevels === undefined) {
    return true;
  }
  return configuredLevels.includes(classe.level);
};

const hasNonZeroAllocation = (alloc: VentilationAllocation | undefined): boolean => {
  if (!alloc) return false;
  return (
    (alloc.whole || 0) > 0 ||
    (alloc.split || 0) > 0 ||
    (alloc.ap || 0) > 0 ||
    (typeof alloc.manualProf === 'number' && alloc.manualProf > 0)
  );
};

export const migrateMatieresNonDestructive = (
  rawMatieres: Matiere[],
  disciplines: Discipline[],
  classes: Classe[],
  ventilationData: VentilationData,
  initialMatieres: Matiere[]
): Matiere[] => {
  const allLevels = getUniqueLevels(classes);
  const levelOrderMap = new Map<string, number>();
  allLevels.forEach((lvl, idx) => levelOrderMap.set(lvl, idx));

  const sortLevels = (lvls: Iterable<string>): string[] =>
    Array.from(new Set(lvls)).sort((a, b) => {
      const oa = levelOrderMap.has(a) ? (levelOrderMap.get(a) as number) : Number.MAX_SAFE_INTEGER;
      const ob = levelOrderMap.has(b) ? (levelOrderMap.get(b) as number) : Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.localeCompare(b);
    });

  const migrated = rawMatieres.map((rawM) => {
    const ref = initialMatieres.find((im) => im.id === rawM.id);
    const existingLevels = getMatiereLevels(rawM);

    // Preserve user officialHours as authoritative when present; only seed from reference if absent
    const mergedOfficialHours: Record<string, number> | undefined =
      rawM.officialHours !== undefined
        ? { ...rawM.officialHours }
        : ref?.officialHours
        ? { ...ref.officialHours }
        : undefined;

    let resolvedLevels: string[];
    if (existingLevels !== undefined) {
      resolvedLevels = existingLevels;
    } else {
      const activeVentLevels: string[] = [];
      classes.forEach((c) => {
        if (hasNonZeroAllocation(ventilationData[c.id]?.[rawM.id])) {
          activeVentLevels.push(c.level);
        }
      });

      if (ref && Array.isArray(ref.levels)) {
        resolvedLevels = sortLevels([...ref.levels, ...activeVentLevels]);
      } else {
        resolvedLevels = sortLevels([...allLevels, ...activeVentLevels]);
      }
    }

    const cleaned: Matiere = {
      ...rawM,
      levels: resolvedLevels,
    };
    if (mergedOfficialHours) {
      cleaned.officialHours = mergedOfficialHours;
    }
    delete (cleaned as Matiere & { allowedLevels?: unknown }).allowedLevels;
    return cleaned;
  });

  return sortMatieresByDisciplines(migrated, disciplines);
};
