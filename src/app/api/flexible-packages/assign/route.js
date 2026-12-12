import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { ROLES } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const session = await getSessionUser(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let where = {};
    if (session.role === ROLES.ADMIN) {
      where = {};
    } else if (session.role === ROLES.INSTITUTE || session.role === ROLES.STAFF) {
      where = { targetType: 'INSTITUTE', instituteId: session.instituteId || -1 };
    } else {
      where = { targetType: 'STUDENT', studentId: session.id };
    }

    const assignments = await prisma.flexiblePackageAssignment.findMany({
      where,
      include: { package: true },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ success: true, assignments });
  } catch (err) {
    console.error('GET /api/flexible-packages/assign error:', err);
    return NextResponse.json({ error: 'Failed to load assignments' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getSessionUser(req);
    if (!session || session.role !== ROLES.ADMIN) {
      return NextResponse.json({ error: 'Forbidden: Main Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const {
      packageId,
      targetType, // "INSTITUTE" | "STUDENT"
      instituteId = null,
      studentId = null,
      assignmentType = 'FREE', // "FREE" | "PAID"
      durationDays = null
    } = body;

    if (!packageId || !['INSTITUTE', 'STUDENT'].includes(targetType)) {
      return NextResponse.json({ error: 'Valid packageId and targetType (INSTITUTE or STUDENT) are required' }, { status: 400 });
    }
    if (targetType === 'INSTITUTE' && !instituteId) {
      return NextResponse.json({ error: 'instituteId is required for INSTITUTE assignment' }, { status: 400 });
    }
    if (targetType === 'STUDENT' && !studentId) {
      return NextResponse.json({ error: 'studentId is required for STUDENT assignment' }, { status: 400 });
    }

    const pkg = await prisma.flexiblePackage.findUnique({ where: { id: Number(packageId) } });
    if (!pkg) {
      return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    }

    const days = Math.max(1, parseInt(durationDays || pkg.durationDays, 10) || 30);
    const startsAt = new Date();
    const expiresAt = new Date(startsAt.getTime() + days * 24 * 60 * 60 * 1000);

    // Free assignments unlock immediately; Paid assignments stay PENDING + inactive until verified server-side
    const isFreeAssignment = assignmentType === 'FREE' || pkg.isFree;

    const assignment = await prisma.flexiblePackageAssignment.create({
      data: {
        packageId: pkg.id,
        targetType,
        instituteId: targetType === 'INSTITUTE' ? Number(instituteId) : null,
        studentId: targetType === 'STUDENT' ? Number(studentId) : null,
        assignmentType: isFreeAssignment ? 'FREE' : 'PAID',
        paymentStatus: isFreeAssignment ? 'FREE' : 'PENDING',
        amountPaid: isFreeAssignment ? 0 : pkg.priceNpr,
        startsAt,
        expiresAt,
        isActive: isFreeAssignment,
        assignedBy: session.id || null
      },
      include: { package: true }
    });

    return NextResponse.json({ success: true, assignment }, { status: 201 });
  } catch (err) {
    console.error('POST /api/flexible-packages/assign error:', err);
    return NextResponse.json({ error: 'Failed to assign package' }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const session = await getSessionUser(req);
    if (!session || session.role !== ROLES.ADMIN) {
      return NextResponse.json({ error: 'Forbidden: Main Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Assignment ID is required' }, { status: 400 });
    }

    await prisma.flexiblePackageAssignment.update({
      where: { id: Number(id) },
      data: { isActive: false }
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/flexible-packages/assign error:', err);
    return NextResponse.json({ error: 'Failed to revoke assignment' }, { status: 500 });
  }
}
