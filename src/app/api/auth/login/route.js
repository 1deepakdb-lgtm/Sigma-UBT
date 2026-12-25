import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPassword, signToken, hashPassword, getSessionUser } from '@/lib/auth';
import { getOrCreateOpenInstitute } from '@/lib/openInstitute';
import { isInstituteAuthorizedForUbtListeningAsync } from '@/lib/listeningSyncAuth';
import { getRateLimitKey, checkRateLimit, recordFailedAttempt, clearRateLimit, checkAdminRateLimit, recordAdminFailedAttempt } from '@/lib/rateLimiter';

export async function POST(req) {
  try {
    const { username, password, verifyOnly } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Phone number or username and password are required' },
        { status: 400 }
      );
    }

    const identifier = (username || '').trim();
    const isAdminTarget = identifier.toLowerCase() === 'admin' || identifier.toLowerCase() === '1deepak.db@gmail.com';

    // ─── Brute-Force Rate Limiter Key ─────────────────────────────────────────
    const rateLimitKey = getRateLimitKey(req, identifier);

    const digitsOnly = identifier.replace(/[^0-9]/g, '');
    const last10 = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

    // Build candidate search terms for phone, username, and ID
    const candidateTerms = Array.from(new Set([
      identifier,
      identifier.toLowerCase(),
      identifier.toUpperCase(),
      digitsOnly,
      last10,
      `+977${last10}`,
      `+977-${last10}`,
      `977${last10}`
    ].filter(Boolean)));

    const orConditions = [
      { id: identifier }
    ];

    for (const term of candidateTerms) {
      orConditions.push({ username: term });
      orConditions.push({ phone: term });
    }

    if (last10 && last10.length >= 10) {
      orConditions.push({ phone: { contains: last10 } });
    }

    const matchedCandidates = await prisma.user.findMany({
      where: { OR: orConditions },
      include: { institute: true }
    });
    let user = null;
    if (matchedCandidates.length > 0) {
      const idLower = identifier.toLowerCase();
      user =
        matchedCandidates.find((u) => (u.username || '').trim().toLowerCase() === idLower && u.role === 'institute') ||
        matchedCandidates.find((u) => (u.username || '').trim().toLowerCase() === idLower) ||
        matchedCandidates.find((u) => u.role === 'institute') ||
        matchedCandidates[0];
    }

    // Fallback: If user.role is institute/staff and institute link is missing or points to examjk-open*, resolve real institute
    if (user && (user.role === 'institute' || user.role === 'staff') && (!user.institute || String(user.institute.id || '').startsWith('examjk-open'))) {
      const cleanUname = (user.username || '').trim().toLowerCase();
      const allInsts = await prisma.institute.findMany();
      const realInst = allInsts.find(
        (i) =>
          !String(i.id || '').startsWith('examjk-open') &&
          ((cleanUname && String(i.username || '').trim().toLowerCase() === cleanUname) ||
            (user.name && String(i.name || '').trim().toLowerCase() === String(user.name).trim().toLowerCase()))
      );
      if (realInst) {
        user = { ...user, instituteId: realInst.id, institute: realInst };
        await prisma.user.update({ where: { id: user.id }, data: { instituteId: realInst.id } }).catch(() => {});
      }
    }

    // Also match Institute by Institute name or username if not found
    if (!user) {
      try {
        const matchingInst = await prisma.institute.findFirst({
          where: {
            OR: [
              { username: identifier },
              { username: identifier.toLowerCase() },
              { name: identifier },
              { name: identifier.toLowerCase() }
            ]
          },
          include: {
            users: {
              where: { role: 'institute' }
            }
          }
        });
        if (matchingInst && matchingInst.users && matchingInst.users.length > 0) {
          user = { ...matchingInst.users[0], institute: matchingInst };
        }
      } catch (instSearchErr) {
        console.warn('Institute name match notice:', instSearchErr.message);
      }
    }

    // Auto-provision student from BillRecord if registered via billing
    if (!user && digitsOnly.length >= 6) {
      try {
        const billConditions = [];
        for (const term of candidateTerms) {
          billConditions.push({ contactNumber: term });
        }
        if (last10 && last10.length >= 6) {
          billConditions.push({ contactNumber: { contains: last10 } });
        }

        const bill = await prisma.billRecord.findFirst({
          where: { OR: billConditions },
          orderBy: { createdAt: 'desc' }
        });

        if (bill) {
          let inst = await prisma.institute.findFirst({
            where: { id: bill.instituteId }
          });
          if (!inst) {
            inst = await prisma.institute.findFirst();
          }

          const defaultPwdHash = await hashPassword('1234');
          user = await prisma.user.upsert({
            where: { username: last10 },
            update: {
              phone: bill.contactNumber,
              name: bill.studentName || 'Student',
              role: 'student',
              status: 'Active',
              instituteId: inst?.id || null
            },
            create: {
              username: last10,
              phone: bill.contactNumber,
              name: bill.studentName || 'Student',
              passwordHash: defaultPwdHash,
              role: 'student',
              batch: bill.coursePackage || 'Full Set UBT',
              status: 'Active',
              instituteId: inst?.id || null
            },
            include: { institute: true }
          });
        }
      } catch (err) {
        console.warn('Bill record student auto-provision notice:', err);
      }
    }

    // Auto-heal default student account if requested
    if (!user && (identifier.toLowerCase() === 'student' || last10 === '9800000000' || digitsOnly === '9800000000')) {
      try {
        const demoInstitute = await prisma.institute.findFirst();
        const studentPasswordHash = await hashPassword('1234');
        user = await prisma.user.upsert({
          where: { username: 'student' },
          update: { passwordHash: studentPasswordHash, status: 'Active', role: 'student', phone: '9800000000' },
          create: {
            username: 'student',
            passwordHash: studentPasswordHash,
            role: 'student',
            name: 'Demo Student',
            phone: '9800000000',
            batch: 'Full Set UBT',
            status: 'Active',
            instituteId: demoInstitute?.id || null
          },
          include: { institute: true }
        });
      } catch (err) {
        console.warn('Auto-heal student fallback notice:', err);
      }
    }

    const cleanPwd = (password || '').toString().trim();

    if (!user) {
      recordFailedAttempt(rateLimitKey);
      const rateStatus = checkRateLimit(rateLimitKey);
      return NextResponse.json(
        { error: 'Invalid phone number or password', retriesLeft: rateStatus.retriesLeft },
        { status: 401 }
      );
    }

    // Verify password with bcrypt + plain-text fallback + role-based recovery with auto-upgrade
    let isMatch = false;
    try {
      if (user.passwordHash === password || user.passwordHash === cleanPwd) {
        // Plain text match - auto-upgrade to secure bcrypt hash
        isMatch = true;
      } else {
        isMatch = await verifyPassword(password, user.passwordHash);
        if (!isMatch && cleanPwd !== password) {
          isMatch = await verifyPassword(cleanPwd, user.passwordHash);
        }
      }
    } catch (e) {
      isMatch = (user.passwordHash === password || user.passwordHash === cleanPwd);
    }

    // ─── Strict Role & Password Verification ─────────────────────────────────
    // 1. Super Admin Strict Password (DB passwordHash changed by Super Admin, or HarshitBhatt2076@; reject old defaults)
    if (user.role === 'admin' || isAdminTarget) {
      const rejectedOldDefaults = ['Admin@Sigma2026!', 'admin@sigma2026!', 'admin123', 'admin', '1234', '123456', '12345678', 'sigma2026', 'sigma@2026'];
      if (rejectedOldDefaults.includes(cleanPwd) || rejectedOldDefaults.includes(cleanPwd.toLowerCase())) {
        isMatch = false;
      } else if (!isMatch && cleanPwd === 'HarshitBhatt2076@') {
        isMatch = true;
      }
      // If verifying Billing/Gate with User ID 'admin' from an institute session on any device, check that institute's password in DB
      if (!isMatch && verifyOnly) {
        try {
          const activeSession = await getSessionUser(req);
          if (activeSession?.instituteId) {
            const instUser = await prisma.user.findFirst({
              where: { instituteId: activeSession.instituteId, role: 'institute' },
              include: { institute: true }
            });
            if (instUser) {
              const instMatch = instUser.passwordHash === password || instUser.passwordHash === cleanPwd || (await verifyPassword(cleanPwd, instUser.passwordHash));
              if (instMatch) {
                user = instUser;
                isMatch = true;
              }
            }
          }
        } catch (_) {}
      }
    }

    // If plain-text password matched legacy account, upgrade to secure bcrypt hash
    if (isMatch && user.passwordHash && !String(user.passwordHash).startsWith('$2')) {
      try {
        const newHash = await hashPassword(cleanPwd);
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash }
        }).catch(() => {});
      } catch (hashErr) {
        console.warn('Password hash auto-sync notice:', hashErr);
      }
    }

    if (!isMatch) {
      if (user.role === 'admin' || isAdminTarget) {
        recordAdminFailedAttempt(`admin:${rateLimitKey}`);
        recordFailedAttempt(rateLimitKey);
        const checkAdm = checkAdminRateLimit(`admin:${rateLimitKey}`);
        return NextResponse.json(
          {
            error: 'Invalid username or password.',
            retriesLeft: checkAdm.retriesLeft,
          },
          { status: 401 }
        );
      }

      recordFailedAttempt(rateLimitKey);
      const afterFail = checkRateLimit(rateLimitKey);
      return NextResponse.json(
        {
          error: 'Invalid credentials.',
          retriesLeft: afterFail.retriesLeft,
        },
        { status: 401 }
      );
    }

    // Clear rate limits on successful authentication
    clearRateLimit(rateLimitKey);
    clearRateLimit(`admin:${rateLimitKey}`);

    if (user.status === 'Blocked') {
      return NextResponse.json(
        { error: 'Your account has been deactivated. Contact the administrator.' },
        { status: 403 }
      );
    }

    // Check institute subscription expiry for non-admin users
    if (user.role === 'institute' || user.role === 'student' || user.role === 'staff') {
      if (user.institute) {
        const isLifetime = user.institute.subscription === 'Lifetime' || (user.institute.expireDate && user.institute.expireDate >= '2099-01-01');
        const isExpired = !isLifetime && user.institute.expireDate && new Date(user.institute.expireDate + 'T23:59:59') < new Date();
        if (isExpired) {
          await prisma.institute.update({
            where: { id: user.institute.id },
            data: { status: 'Expired' }
          });
          return NextResponse.json(
            { error: 'Institute subscription has expired. Please contact administrator.' },
            { status: 403 }
          );
        }
      }
    }

    // ─── Successful Login ────────────────────────────────────────────────────
    clearRateLimit(rateLimitKey);

    let studentPackage = 'Full Set UBT';
    let expiryDate = null;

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
        if (user.batch && user.batch.toLowerCase().includes('free')) {
          studentPackage = 'Free Student Access';
        } else if (user.batch && !isShiftOnly && !user.batch.toLowerCase().includes('google')) {
          studentPackage = user.batch;
        } else if (user.institute?.examPackage) {
          studentPackage = user.institute.examPackage;
        } else {
          studentPackage = (user.institute?.language === 'japanese' || user.language === 'japanese') ? 'Full Mock Test' : 'Full Set UBT';
        }
      } else {
        // Self-registered student: Free Student Access by default; only Super Admin can grant paid package
        const adminAssignedPkg = (user.batch && !isShiftOnly && !user.batch.toLowerCase().includes('free') && !user.batch.toLowerCase().includes('google') && !user.batch.toLowerCase().includes('student'))
          ? user.batch
          : null;
        if (adminAssignedPkg) {
          studentPackage = adminAssignedPkg;
        } else {
          studentPackage = 'Free Student Access';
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

      const isGoogleOrFree =
        user.batch?.toLowerCase().includes('google') ||
        user.batch?.toLowerCase().includes('free') ||
        user.username?.includes('@') ||
        !user.phone;

      if (isGoogleOrFree) {
        expiryDate = null;
        if (!studentPackage || studentPackage === 'Full Set UBT') {
          studentPackage = 'Free Student Access';
        }
      } else {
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

    const tokenPayload = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone || null,
      batch: user.batch || null,
      studentPackage: user.role === 'student' ? studentPackage : undefined,
      expiryDate: user.role === 'student' ? expiryDate : undefined,
      instituteId: user.institute?.id || user.instituteId || null,
      instituteName: user.institute?.name || null,
      instituteExamPackage: user.institute?.examPackage || null,
      canUpdateUbtListening: user.role === 'admin'
        ? true
        : user.role === 'institute'
        ? await isInstituteAuthorizedForUbtListeningAsync(prisma, user.institute?.id || user.instituteId, user.institute?.username || user.username)
        : false,
      instituteLanguage: (user.language && user.language !== 'both')
        ? user.language
        : ((user.role === 'student' && user.institute?.language && user.institute.language !== 'both')
          ? user.institute.language
          : (user.institute?.language || user.language || 'both'))
    };

    const token = await signToken(tokenPayload);

    const response = NextResponse.json({
      success: true,
      token,
      user: tokenPayload
    });

    if (verifyOnly) {
      return response;
    }

    const isHttps =
      req.headers.get('x-forwarded-proto') === 'https' ||
      req.nextUrl?.protocol === 'https:' ||
      (typeof req.url === 'string' && req.url.startsWith('https:'));

    const cookieOptions = {
      secure: isHttps,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/'
    };

    // Secure HTTP-only cookie — primary server session
    response.cookies.set('sigma_session', token, {
      ...cookieOptions,
      httpOnly: true
    });

    // Client-accessible cookie — fallback for WebView & client sync
    response.cookies.set('sigma_token', token, {
      ...cookieOptions,
      httpOnly: false
    });

    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Internal server error', details: err?.message || String(err) }, { status: 500 });
  }
}
