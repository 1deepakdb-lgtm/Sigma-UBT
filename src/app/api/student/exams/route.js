import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireStudent } from '@/lib/rbac';
import { isSetCoveredByPackage } from '@/lib/packageAccess';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { session } = await requireStudent(req);

    // If no active student session, return published sets with strict DB free status only
    if (!session) {
      const publicSets = await prisma.examSet.findMany({
        where: { isPublished: true, isPrivate: false },
        include: {
          package: true,
          _count: { select: { questions: true } }
        },
        orderBy: { name: 'asc' }
      });

      const mapped = publicSets.map(set => {
        const setIsFree = Boolean(
          set.isFree === true ||
          set.setType === 'FREE' ||
          (set.name || '').toLowerCase().includes('free demo')
        );
        return {
          id: set.id,
          name: set.name,
          packageName: set.packageName || set.package?.name || (set.setType === 'MOCK' ? 'Mock Test' : 'Full Set UBT'),
          packageId: set.packageId,
          creatorInstituteId: set.creatorInstituteId,
          creatorInstituteName: set.creatorInstituteName,
          isPrivate: set.isPrivate,
          isPublished: set.isPublished,
          isFree: setIsFree,
          price: setIsFree ? 0 : 30,
          setType: set.setType,
          duration: set.duration,
          questionsCount: set._count?.questions || 40,
          isUnlocked: setIsFree,
          isInstituteSet: false
        };
      });

      return NextResponse.json({
        success: true,
        sets: mapped,
        pastResults: []
      });
    }

    // Fetch student profile including institute and assigned exam sets
    const studentUser = await prisma.user.findUnique({
      where: { id: session.id },
      include: {
        institute: {
          include: {
            examSets: true
          }
        }
      }
    });

    const isInstituteStudent = Boolean(
      studentUser?.instituteId &&
      !studentUser.instituteId.startsWith('examjk-open') &&
      studentUser.institute &&
      !studentUser.institute.id.startsWith('examjk-open')
    );

    const instituteId = isInstituteStudent ? studentUser.instituteId : null;
    const studentBatch = studentUser?.batch || null;
    const shiftNames = ['morning', 'day', 'evening', 'night', 'afternoon'];

    const isExplicitFreeBatch = Boolean(studentBatch && studentBatch.toLowerCase().includes('free'));

    // For institute student: their assigned package (or institute package if shift-only/unset; null if explicitly Free only)
    // For self-registered student: ONLY if Super Admin explicitly assigned a paid package to studentBatch
    const assignedPkg = isInstituteStudent
      ? (isExplicitFreeBatch
          ? null
          : (studentBatch && !shiftNames.includes(studentBatch.toLowerCase().trim()) && !studentBatch.toLowerCase().includes('google'))
          ? studentBatch
          : (studentUser?.institute?.examPackage || null))
      : ((studentBatch && !shiftNames.includes(studentBatch.toLowerCase().trim()) && !studentBatch.toLowerCase().includes('free') && !studentBatch.toLowerCase().includes('google') && !studentBatch.toLowerCase().includes('student')) ? studentBatch : null);

    // Filter sets based on strict institute isolation:
    // Students can see global published sets OR their own institute's sets
    const setsWhere = {
      OR: [
        { isPublished: true, isPrivate: false },
        ...(instituteId ? [{ creatorInstituteId: instituteId }] : [])
      ]
    };

    const sets = await prisma.examSet.findMany({
      where: setsWhere,
      include: {
        package: true,
        _count: { select: { questions: true } }
      },
      orderBy: { name: 'asc' }
    });

    const dbPackages = await prisma.examPackage.findMany({
      include: { sets: { select: { name: true } } }
    }).catch(() => []);
    const mappedPackages = dbPackages.map((p) => ({
      id: p.id,
      name: p.name,
      includedSets: Array.isArray(p.sets) ? p.sets.map((s) => s.name) : []
    }));

    // Check past results for this student
    const results = await prisma.examResult.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: 'desc' }
    });

    // Fetch individual approved/released purchases for this student
    const studentPhone = studentUser?.phone || studentUser?.username || '';
    const cleanPhone = studentPhone.replace(/[^0-9]/g, '').slice(-10);

    const paidTransactions = await prisma.paymentTransaction.findMany({
      where: {
        OR: [
          { userId: session.id },
          ...(studentPhone ? [{ studentPhone: studentPhone }] : []),
          ...(cleanPhone ? [{ studentPhone: { contains: cleanPhone } }] : []),
          ...(studentUser?.name ? [{ studentName: studentUser.name }] : [])
        ],
        status: { in: ['COMPLETE', 'Released'] }
      }
    });

    const releasedSetKeys = new Set();
    const releasedPkgKeys = new Set();
    paidTransactions.forEach((pt) => {
      if (pt.itemType === 'package') {
        if (pt.itemName) releasedPkgKeys.add(pt.itemName.toLowerCase().trim());
        if (pt.itemId) releasedPkgKeys.add(pt.itemId.toLowerCase().trim());
      } else {
        if (pt.itemId) releasedSetKeys.add(pt.itemId.toLowerCase().trim());
        if (pt.itemName) releasedSetKeys.add(pt.itemName.toLowerCase().trim());
      }
    });

    // Check student language track for strict Korean vs Japanese isolation
    const studentLang = (studentUser?.institute?.language && studentUser.institute.language !== 'both')
      ? studentUser.institute.language
      : (studentUser?.language && studentUser.language !== 'both' ? studentUser.language : (studentUser?.institute?.language || studentUser?.language || 'both'));

    const isPureKorean = studentLang === 'korean';
    const isPureJapanese = studentLang === 'japanese';

    // Map sets with unlocked status based on institute packages, ownership, and releases
    const instituteReleasedSetIds = new Set(
      (studentUser?.institute?.examSets || []).map(ies => ies.examSetId)
    );

    const enrichedSets = sets
      .filter(set => {
        const setNameNorm = (set.name || '').toLowerCase();
        const setPkgNorm = (set.packageName || set.package?.name || '').toLowerCase();
        const isJp = Boolean(
          set.setType === 'MOCK' ||
          set.track === 'japanese' ||
          setNameNorm.includes('mock') ||
          setNameNorm.includes('jlpt') ||
          setNameNorm.includes('jft') ||
          setNameNorm.includes('nat') ||
          setPkgNorm.includes('mock')
        );

        // Korean students NEVER see Japanese sets
        if (isPureKorean && isJp) return false;
        // Japanese students NEVER see Korean UBT sets
        if (isPureJapanese && !isJp) return false;
        return true;
      })
      .map(set => {
        const isCreatedByMyInstitute = Boolean(
          instituteId &&
          set.creatorInstituteId &&
          set.creatorInstituteId === instituteId
        );

        const isExplicitlyReleasedToInstitute = instituteReleasedSetIds.has(set.id);
        const setIsFree = Boolean(
          set.isFree === true ||
          set.setType === 'FREE' ||
          (set.name || '').toLowerCase().includes('free demo')
        );

        const sIdLower = String(set.id || '').toLowerCase().trim();
        const sNameLower = String(set.name || '').toLowerCase().trim();
        const sPkgLower = String(set.packageName || set.package?.name || '').toLowerCase().trim();
        const isIndividuallyPaid = Boolean(
          releasedSetKeys.has(sIdLower) ||
          releasedSetKeys.has(sNameLower) ||
          (sPkgLower && releasedPkgKeys.has(sPkgLower)) ||
          Array.from(releasedPkgKeys).some((pkg) => isSetCoveredByPackage(set, pkg, mappedPackages))
        );

        const hasPackageUnlock = Boolean(assignedPkg && isSetCoveredByPackage(set, assignedPkg, mappedPackages));
        const hasInstituteSetAccess = Boolean(
          isInstituteStudent && (isCreatedByMyInstitute || isExplicitlyReleasedToInstitute)
        );
        const isUnlocked = Boolean(
          setIsFree || isIndividuallyPaid || hasPackageUnlock || hasInstituteSetAccess
        );

        return {
          id: set.id,
          name: set.name,
          packageName: set.packageName || set.package?.name || (set.setType === 'MOCK' ? 'Mock Test' : 'Full Set UBT'),
          packageId: set.packageId,
          creatorInstituteId: set.creatorInstituteId,
          creatorInstituteName: set.creatorInstituteName,
          isPrivate: set.isPrivate,
          isPublished: set.isPublished,
          isFree: setIsFree,
          price: isUnlocked ? 0 : 30,
          setType: set.setType,
          duration: set.duration,
          questionsCount: set._count?.questions || 40,
          isUnlocked,
          isInstituteSet: isCreatedByMyInstitute || isExplicitlyReleasedToInstitute
        };
      });

    return NextResponse.json({
      sets: enrichedSets,
      pastResults: results,
      institute: studentUser?.institute ? {
        id: studentUser.institute.id,
        name: studentUser.institute.name,
        examPackage: studentUser.institute.examPackage,
        language: studentUser.institute.language,
        status: studentUser.institute.status
      } : null
    });
  } catch (err) {
    console.error('Error fetching student exams:', err);
    return NextResponse.json({ error: 'Failed to fetch exams', message: err?.message }, { status: 500 });
  }
}
