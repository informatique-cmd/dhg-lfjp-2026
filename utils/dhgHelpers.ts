import { Classe, Discipline, Matiere, VentilationAllocation, VentilationData } from '../types';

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

    // Preserve user officialHours while filling missing B.O. reference keys gently
    const mergedOfficialHours: Record<string, number> | undefined =
      rawM.officialHours || ref?.officialHours
        ? {
            ...(ref?.officialHours || {}),
            ...(rawM.officialHours || {}),
          }
        : undefined;

    let resolvedLevels: string[];
    if (existingLevels !== undefined) {
      resolvedLevels = existingLevels;
    } else {
      // Soft migration: deduce active levels from filled cells + reference defaults
      const activeVentLevels: string[] = [];
      classes.forEach((c) => {
        if (hasNonZeroAllocation(ventilationData[c.id]?.[rawM.id])) {
          activeVentLevels.push(c.level);
        }
      });

      if (ref && Array.isArray(ref.levels)) {
        resolvedLevels = sortLevels([...ref.levels, ...activeVentLevels]);
      } else {
        // Legacy subject with no level restriction previously allowed all levels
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
