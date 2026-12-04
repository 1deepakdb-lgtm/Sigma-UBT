export const EPS_LISTENING_STUDIO_PKG = 'EPS Listening Studio (Dictionary AI Studio)';
export const ALL_PACKAGE_NAME = 'All Package';

function normalizeToken(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Split a multi-package string (e.g. "Full Set UBT, EPS Listening Studio" or "Full Set UBT + Model Question Bank")
 * into trimmed, non-empty package names.
 */
export function splitPackageList(pkgName) {
  if (!pkgName) return [];
  return String(pkgName)
    .split(/[,+]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Check if a package name represents the all-inclusive bundle ("All Package" / "Full Package").
 */
export function isAllPackage(pkgName) {
  if (!pkgName) return false;
  const parts = splitPackageList(pkgName);
  return parts.some((part) => {
    const n = normalizeToken(part);
    return (
      n === 'allpackage' ||
      n === 'allpackages' ||
      n === 'fullpackage' ||
      n === 'all' ||
      n.startsWith('allpackage')
    );
  });
}

/**
 * Check if an assigned package grants access to Dictionary -> AI Studio -> EPS Listening Studio (Q21-Q40).
 */
export function hasEpsListeningStudioAccess(pkgName) {
  if (!pkgName) return false;
  if (isAllPackage(pkgName)) return true;
  const n = normalizeToken(pkgName);
  return (
    n.includes('epslisteningstudio') ||
    n.includes('listeningstudio') ||
    n.includes('aistudio')
  );
}

/**
 * Check whether an exam set is covered by a single package name.
 */
export function isSetCoveredBySinglePackage(set, pkgName, examPackagesList = []) {
  if (!set || !pkgName) return false;
  const targetPkgNorm = normalizeToken(pkgName);
  if (!targetPkgNorm) return false;

  // All Package / Full Package grants access to all exam sets
  if (isAllPackage(pkgName)) {
    return true;
  }

  // Explicitly configured includedSets on matching ExamPackage object
  if (Array.isArray(examPackagesList) && examPackagesList.length > 0) {
    const matchingPkg = examPackagesList.find((p) => normalizeToken(p?.name) === targetPkgNorm);
    if (matchingPkg && Array.isArray(matchingPkg.includedSets)) {
      const match = matchingPkg.includedSets.some((sName) => {
        const incNorm = normalizeToken(sName);
        return (
          incNorm === normalizeToken(set.name) ||
          incNorm === normalizeToken(set.id) ||
          incNorm === normalizeToken(set.title)
        );
      });
      if (match) return true;
    }
  }

  const setPkgNorm = normalizeToken(set.packageName || set.package?.name || '');
  const setNameNorm = normalizeToken(set.name || '');
  const isJp = Boolean(
    set.track === 'japanese' ||
    set.level ||
    set.setType === 'MOCK' ||
    (set.id && (String(set.id).startsWith('jlpt-') || String(set.id).startsWith('jft-'))) ||
    setNameNorm.includes('mock') ||
    setNameNorm.includes('jlpt') ||
    setNameNorm.includes('jft') ||
    setNameNorm.includes('nat') ||
    setPkgNorm.includes('mock')
  );

  // Direct Specific Exam / Particular Exam Set match
  const cleanTarget = targetPkgNorm.replace('specificexam', '');
  if (
    setNameNorm &&
    (targetPkgNorm === setNameNorm ||
      cleanTarget === setNameNorm ||
      (set.id && targetPkgNorm === normalizeToken(set.id)))
  ) {
    return true;
  }

  if (setPkgNorm && targetPkgNorm === setPkgNorm) return true;
  if (targetPkgNorm.includes('chapter') && (setPkgNorm.includes('chapter') || setNameNorm.includes('chapter'))) return true;
  if (targetPkgNorm.includes('100') && (setPkgNorm.includes('100') || setNameNorm.includes('100'))) return true;
  if (targetPkgNorm.includes('50') && (setPkgNorm.includes('50') || setNameNorm.includes('50'))) return true;
  if (targetPkgNorm.includes('model') && (setPkgNorm.includes('model') || setNameNorm.includes('model'))) return true;

  // Korean Full Set UBT covers standard EPS full UBT sets (not chapter, not model, not Japanese mock)
  if (
    targetPkgNorm.includes('full') &&
    !targetPkgNorm.includes('mock') &&
    !isJp &&
    !setPkgNorm.includes('chapter') &&
    !setPkgNorm.includes('model') &&
    !setNameNorm.includes('chapter') &&
    !setNameNorm.includes('model')
  ) {
    return true;
  }

  // Japanese Full Mock Test package covers all Japanese mock sets
  if ((targetPkgNorm.includes('full') || targetPkgNorm.includes('all')) && targetPkgNorm.includes('mock')) {
    if (isJp) return true;
  }

  // Specific Japanese Package tracks
  if (targetPkgNorm.includes('jft') && (setNameNorm.includes('jft') || setPkgNorm.includes('jft'))) return true;
  if (targetPkgNorm.includes('nat') && (setNameNorm.includes('nat') || setPkgNorm.includes('nat'))) return true;
  if (targetPkgNorm.includes('jlpt') && (setNameNorm.includes('jlpt') || setPkgNorm.includes('jlpt'))) return true;
  if (targetPkgNorm.includes('mock') && (setNameNorm.includes('mock') || setPkgNorm.includes('mock'))) return true;

  return false;
}

/**
 * Check whether an exam set is covered by a (possibly comma/plus-separated) package assignment string.
 */
export function isSetCoveredByPackage(set, pkgName, examPackagesList = []) {
  if (!set || !pkgName) return false;
  if (isAllPackage(pkgName)) return true;
  const parts = splitPackageList(pkgName);
  return parts.some((item) => isSetCoveredBySinglePackage(set, item, examPackagesList));
}
