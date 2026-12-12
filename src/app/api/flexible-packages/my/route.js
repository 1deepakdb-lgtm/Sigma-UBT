import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { ROLES } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

/**
 * Returns only active, non-expired, unlocked Flexible Packages
 * for the authenticated user according to strict role isolation.
 */
export async function GET(req) {
  try {
    const session = await getSessionUser(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();

    if (session.role === ROLES.ADMIN) {
      const allPackages = await prisma.flexiblePackage.findMany({
        orderBy: { createdAt: 'desc' }
      });
      return NextResponse.json({ success: true, role: session.role, packages: allPackages });
    }

    let where = {
      isActive: true,
      expiresAt: { gt: now },
      paymentStatus: { in: ['FREE', 'VERIFIED'] },
      package: { isActive: true }
    };

    if (session.role === ROLES.INSTITUTE || session.role === ROLES.STAFF) {
      where.targetType = 'INSTITUTE';
      where.instituteId = session.instituteId || -1;
    } else {
      // Individual Student: only their own purchased/assigned packages
      where.targetType = 'STUDENT';
      where.studentId = session.id;
    }

    const activeAssignments = await prisma.flexiblePackageAssignment.findMany({
      where,
      include: { package: true },
      orderBy: { expiresAt: 'asc' }
    });

    return NextResponse.json({
      success: true,
      role: session.role,
      assignments: activeAssignments
    });
  } catch (err) {
    console.error('GET /api/flexible-packages/my error:', err);
    return NextResponse.json({ error: 'Failed to load user packages' }, { status: 500 });
  }
}
