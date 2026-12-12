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

    const isAdmin = session.role === ROLES.ADMIN;
    const packages = await prisma.flexiblePackage.findMany({
      where: isAdmin ? {} : { isActive: true },
      orderBy: { createdAt: 'desc' },
      include: isAdmin
        ? { _count: { select: { assignments: true } } }
        : undefined
    });

    return NextResponse.json({ success: true, packages });
  } catch (err) {
    console.error('GET /api/flexible-packages error:', err);
    return NextResponse.json({ error: 'Failed to load flexible packages' }, { status: 500 });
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
      name,
      description = '',
      packageType = 'COMBINED',
      isFree = false,
      priceNpr = 0,
      durationDays = 30,
      allowedSetIds = [],
      allowedAudioIds = [],
      isActive = true
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: 'Package name is required' }, { status: 400 });
    }

    const validTypes = ['UBT', 'LISTENING', 'COMBINED'];
    const normalizedType = validTypes.includes(packageType) ? packageType : 'COMBINED';

    const created = await prisma.flexiblePackage.create({
      data: {
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        packageType: normalizedType,
        isFree: Boolean(isFree),
        priceNpr: Boolean(isFree) ? 0 : Math.max(0, Number(priceNpr) || 0),
        durationDays: Math.max(1, parseInt(durationDays, 10) || 30),
        allowedSetIds: JSON.stringify(Array.isArray(allowedSetIds) ? allowedSetIds : []),
        allowedAudioIds: JSON.stringify(Array.isArray(allowedAudioIds) ? allowedAudioIds : []),
        isActive: Boolean(isActive),
        createdBy: session.id || null
      }
    });

    return NextResponse.json({ success: true, package: created }, { status: 201 });
  } catch (err) {
    console.error('POST /api/flexible-packages error:', err);
    return NextResponse.json({ error: 'Failed to create flexible package' }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await getSessionUser(req);
    if (!session || session.role !== ROLES.ADMIN) {
      return NextResponse.json({ error: 'Forbidden: Main Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) {
      return NextResponse.json({ error: 'Package ID is required' }, { status: 400 });
    }

    const data = {};
    if (updates.name !== undefined) data.name = String(updates.name).trim();
    if (updates.description !== undefined) data.description = updates.description ? String(updates.description).trim() : null;
    if (updates.packageType !== undefined && ['UBT', 'LISTENING', 'COMBINED'].includes(updates.packageType)) {
      data.packageType = updates.packageType;
    }
    if (updates.isFree !== undefined) {
      data.isFree = Boolean(updates.isFree);
      if (data.isFree) data.priceNpr = 0;
    }
    if (updates.priceNpr !== undefined && !data.isFree) {
      data.priceNpr = Math.max(0, Number(updates.priceNpr) || 0);
    }
    if (updates.durationDays !== undefined) {
      data.durationDays = Math.max(1, parseInt(updates.durationDays, 10) || 30);
    }
    if (updates.allowedSetIds !== undefined) {
      data.allowedSetIds = JSON.stringify(Array.isArray(updates.allowedSetIds) ? updates.allowedSetIds : []);
    }
    if (updates.allowedAudioIds !== undefined) {
      data.allowedAudioIds = JSON.stringify(Array.isArray(updates.allowedAudioIds) ? updates.allowedAudioIds : []);
    }
    if (updates.isActive !== undefined) data.isActive = Boolean(updates.isActive);

    const updated = await prisma.flexiblePackage.update({
      where: { id: Number(id) },
      data
    });

    return NextResponse.json({ success: true, package: updated });
  } catch (err) {
    console.error('PATCH /api/flexible-packages error:', err);
    return NextResponse.json({ error: 'Failed to update flexible package' }, { status: 500 });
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
      return NextResponse.json({ error: 'Package ID is required' }, { status: 400 });
    }

    await prisma.flexiblePackage.delete({ where: { id: Number(id) } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/flexible-packages error:', err);
    return NextResponse.json({ error: 'Failed to delete flexible package' }, { status: 500 });
  }
}
