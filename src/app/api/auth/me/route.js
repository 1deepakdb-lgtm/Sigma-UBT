import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { isInstituteAuthorizedForUbtListeningAsync } from '@/lib/listeningSyncAuth';

export async function GET(req) {
  try {
    const session = await getSessionUser(req);
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    let user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        phone: true,
        batch: true,
        status: true,
        language: true,
        createdAt: true,
        instituteId: true,
        institute: {
          select: {
            id: true,
            name: true,
            username: true,
            subscription: true,
            expireDate: true,
            status: true,
            logoUrl: true,
            watermarkText: true,
            examPackage: true,
            language: true
          }
        }
      }
    });

    // If an institute was deleted & recreated cleanly using the same login username, recover active record
    if (!user && session.username && (session.role === 'institute' || session.role === 'staff')) {
      const cleanSessionUsername = String(session.username).trim().toLowerCase();
      const candidates = await prisma.user.findMany({
        where: { role: { in: ['institute', 'staff'] } },
        select: {
          id: true,
          username: true,
          name: true,
          role: true,
          phone: true,
          batch: true,
          status: true,
          language: true,
          createdAt: true,
          instituteId: true,
          institute: {
            select: {
              id: true,
              name: true,
              username: true,
              subscription: true,
              expireDate: true,
              status: true,
              logoUrl: true,
              watermarkText: true,
              examPackage: true,
              language: true
            }
          }
        }
      });
      const matched =
        candidates.find((u) => (u.username || '').trim().toLowerCase() === cleanSessionUsername && u.role === session.role) ||
        candidates.find((u) => (u.username || '').trim().toLowerCase() === cleanSessionUsername);
      if (matched && matched.status !== 'Blocked') {
        user = matched;
      }
    }

    if (!user) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    // Fallback institute resolution if user.instituteId wasn't directly linked yet or pointed to examjk-open*
    if ((!user.institute || String(user.institute.id || '').startsWith('examjk-open')) && (user.role === 'institute' || user.role === 'staff')) {
      const cleanUname = (user.username || '').trim().toLowerCase();
      const instSelect = {
        id: true,
        name: true,
        username: true,
        subscription: true,
        expireDate: true,
        status: true,
        logoUrl: true,
        watermarkText: true,
        examPackage: true,
        language: true
      };
      let resolvedInst = null;
      if (user.instituteId && !String(user.instituteId).startsWith('examjk-open')) {
        resolvedInst = await prisma.institute.findUnique({ where: { id: user.instituteId }, select: instSelect });
      }
      if (!resolvedInst && user.role === 'institute') {
        const allInsts = await prisma.institute.findMany({ select: instSelect });
        resolvedInst = allInsts.find(
          (i) =>
            !String(i.id || '').startsWith('examjk-open') &&
            !String(i.username || '').startsWith('examjk-open') &&
            ((cleanUname && String(i.username || '').trim().toLowerCase() === cleanUname) ||
              (user.name && String(i.name || '').trim().toLowerCase() === String(user.name).trim().toLowerCase()))
        ) || null;
      }
      if (resolvedInst) {
        user = { ...user, instituteId: resolvedInst.id, institute: resolvedInst };
        await prisma.user.update({ where: { id: user.id }, data: { instituteId: resolvedInst.id } }).catch(() => {});
      }
    }

    let studentPackage = 'Full Set UBT';
    let expiryDate = null;
    let isGoogleOrFree = false;
    let serverUnlockedSets = [];
    let serverPurchasedPackages = [];

    if (user.role === 'student') {
      const shiftNames = ['morning', 'day', 'evening', 'night', 'afternoon'];
      const isShiftOnly = user.batch && shiftNames.includes(user.batch.toLowerCase().trim());
      const hasRealInstitute = Boolean(
        user.instituteId &&
        !user.instituteId.startsWith('examjk-open') &&
        user.institute &&
        !user.institute.id.startsWith('examjk-open')
      );

      if (hasRealInstitute) {
        // Enrolled institute child uses institute-assigned package (or Free Student Access if explicitly cleared to free)
        const isExplicitFreeBatch = Boolean(user.batch && user.batch.toLowerCase().includes('free'));
        if (isExplicitFreeBatch) {
          studentPackage = 'Free Student Access';
          isGoogleOrFree = true;
        } else if (user.batch && !isShiftOnly && !user.batch.toLowerCase().includes('google')) {
          studentPackage = user.batch;
          isGoogleOrFree = false;
        } else if (user.institute?.examPackage) {
          studentPackage = user.institute.examPackage;
          isGoogleOrFree = false;
        } else {
          studentPackage = (user.institute?.language === 'japanese' || user.language === 'japanese') ? 'Full Mock Test' : 'Full Set UBT';
          isGoogleOrFree = false;
        }
      } else {
        // Self-registered / Google student
        // STRICT RULE: Can ONLY access Free services by default!
        // ONLY Super Admin can grant them access to a paid package!
        const adminAssignedPkg = (user.batch && !isShiftOnly && !user.batch.toLowerCase().includes('free') && !user.batch.toLowerCase().includes('google') && !user.batch.toLowerCase().includes('student'))
          ? user.batch
          : null;

        if (adminAssignedPkg) {
          studentPackage = adminAssignedPkg;
          isGoogleOrFree = false;
        } else {
          studentPackage = 'Free Student Access';
          isGoogleOrFree = true;
        }
      }

      if (user.phone) {
        const cleanDigits = user.phone.replace(/[^0-9]/g, '');
        const last10 = cleanDigits.slice(-10);
        const bill = await prisma.billRecord.findFirst({
          where: {
            OR: [
              { contactNumber: user.phone },
              ...(last10.length >= 6 ? [{ contactNumber: { contains: last10 } }] : [])
            ]
          },
          orderBy: { createdAt: 'desc' }
        });

        if (bill) {
          if (bill.coursePackage && !shiftNames.includes(bill.coursePackage.toLowerCase().trim())) {
            studentPackage = bill.coursePackage;
          }
          if (bill.date) {
            const bDate = new Date(bill.date);
            if (!isNaN(bDate.getTime())) {
              const pkgLower = (bill.coursePackage || '').toLowerCase();
              let durationMonths = 1;
              if (pkgLower.includes('6 month') || pkgLower.includes('6 months')) durationMonths = 6;
              else if (pkgLower.includes('3 month') || pkgLower.includes('3 months')) durationMonths = 3;
              else if (pkgLower.includes('2 month') || pkgLower.includes('2 months')) durationMonths = 2;
              else if (pkgLower.includes('15 day') || pkgLower.includes('15 days')) {
                bDate.setDate(bDate.getDate() + 15);
                expiryDate = bDate.toISOString().split('T')[0];
              }
              if (!expiryDate) {
                bDate.setMonth(bDate.getMonth() + durationMonths);
                expiryDate = bDate.toISOString().split('T')[0];
              }
            }
          }
        }
      }

      // Permanent Persistence: Check paymentTransaction table for completed sets/packages
      try {
        const userPhone = user.phone || user.username || '';
        const cleanPhone = userPhone.replace(/[^0-9]/g, '').slice(-10);
        const paidTxs = await prisma.paymentTransaction.findMany({
          where: {
            AND: [
              {
                OR: [
                  { userId: user.id },
                  ...(userPhone ? [{ studentPhone: userPhone }] : []),
                  ...(cleanPhone ? [{ studentPhone: { contains: cleanPhone } }] : [])
                ]
              },
              { status: { in: ['COMPLETE', 'Released'] } }
            ]
          }
        });

        paidTxs.forEach(pt => {
          if (pt.itemType === 'set') {
            if (pt.itemId) serverUnlockedSets.push(pt.itemId);
            if (pt.itemName) serverUnlockedSets.push(pt.itemName);
          } else if (pt.itemType === 'package') {
            if (pt.itemName) serverPurchasedPackages.push(pt.itemName);
            if (pt.itemId) serverPurchasedPackages.push(pt.itemId);
          }
        });

        if (serverPurchasedPackages.length > 0) {
          studentPackage = serverPurchasedPackages.join(', ');
          isGoogleOrFree = false;
        }
      } catch (txErr) {
        console.warn('[Me] paymentTransaction lookup notice:', txErr.message);
      }

      if (isGoogleOrFree) {
        expiryDate = null;
      } else {
        // Calculate package expiry date (from creation date if not already set from bill)
        if (!expiryDate && user.createdAt) {
          const cDate = new Date(user.createdAt);
          const batchLower = (user.batch || '').toLowerCase();
          let durationMonths = 1;
          if (batchLower.includes('6 month') || batchLower.includes('6 months')) durationMonths = 6;
          else if (batchLower.includes('3 month') || batchLower.includes('3 months')) durationMonths = 3;
          else if (batchLower.includes('2 month') || batchLower.includes('2 months')) durationMonths = 2;
          else if (batchLower.includes('15 day') || batchLower.includes('15 days')) {
            cDate.setDate(cDate.getDate() + 15);
            expiryDate = cDate.toISOString().split('T')[0];
          }
          if (!expiryDate) {
            cDate.setMonth(cDate.getMonth() + durationMonths);
            expiryDate = cDate.toISOString().split('T')[0];
          }
        }

        if (!expiryDate && user.institute?.expireDate) {
          expiryDate = user.institute.expireDate;
        }

        if (!expiryDate) {
          const d = new Date();
          d.setMonth(d.getMonth() + 1);
          expiryDate = d.toISOString().split('T')[0];
        }
      }
    }

    const canUpdateUbtListening = user.role === 'admin'
      ? true
      : user.role === 'institute'
      ? await isInstituteAuthorizedForUbtListeningAsync(prisma, user.institute?.id || user.instituteId, user.institute?.username || user.username)
      : false;

    return NextResponse.json({
      authenticated: true,
      user: {
        ...user,
        instituteName: user.institute?.name || null,
        instituteExamPackage: user.institute?.examPackage || null,
        canUpdateUbtListening,
        studentPackage,
        unlockedSets: Array.from(new Set(serverUnlockedSets)),
        purchasedPackages: Array.from(new Set(serverPurchasedPackages)),
        expiryDate: isGoogleOrFree ? null : expiryDate,
        isFreeStudent: Boolean(isGoogleOrFree),
        instituteLanguage: (user.language && user.language !== 'both')
          ? user.language
          : ((user.role === 'student' && user.institute?.language && user.institute.language !== 'both')
            ? user.institute.language
            : (user.institute?.language || user.language || 'both'))
      }
    });
  } catch (err) {
    console.error('Me error:', err);
    return NextResponse.json({ authenticated: false, user: null, error: err?.message || 'Session unavailable' }, { status: 401 });
  }
}
