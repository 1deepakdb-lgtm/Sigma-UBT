import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstituteOrAdmin, ROLES } from '@/lib/rbac';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function resolveSessionInstId(session, fallbackId = null) {
  if (session?.instituteId) return session.instituteId;
  if (session?.id) {
    const u = await prisma.user.findUnique({
      where: { id: session.id },
      select: { instituteId: true, username: true }
    });
    if (u?.instituteId) return u.instituteId;
    if (u?.username) {
      const inst = await prisma.institute.findFirst({
        where: { OR: [{ username: u.username }, { name: u.username }] },
        select: { id: true }
      });
      if (inst?.id) return inst.id;
    }
  }
  return fallbackId || null;
}

export async function GET(req) {
  try {
    const session = await getSessionUser(req);
    const { searchParams } = new URL(req.url);
    const instituteId = searchParams.get('instituteId');
    const creatorName = searchParams.get('creatorName');
    const all = searchParams.get('all') === 'true';
    const superadmin = searchParams.get('superadmin') === 'true';

    // Strictly verify admin role from session — do not trust client query param alone
    const isSuperAdminView = (session?.role === ROLES.ADMIN) && (all || superadmin);

    // Filter sets based on institute isolation
    let setsWhere = {};
    let packagesWhere = {};

    if (!isSuperAdminView) {
      // Non-superadmin callers can ONLY see global published sets OR their own institute's sets
      const effectiveInstId = await resolveSessionInstId(session, instituteId);
      const orConditions = [{ isPublished: true }];
      if (effectiveInstId) orConditions.push({ creatorInstituteId: effectiveInstId });

      setsWhere = { OR: orConditions };
      packagesWhere = {
        OR: [
          { isPublished: true },
          ...(effectiveInstId ? [{ creatorInstituteId: effectiveInstId }] : [])
        ]
      };
    }

    const packages = await prisma.examPackage.findMany({
      where: packagesWhere,
      include: {
        sets: {
          include: {
            _count: { select: { questions: true } }
          }
        }
      },
      orderBy: { name: 'asc' }
    });

    const sets = await prisma.examSet.findMany({
      where: setsWhere,
      include: {
        package: true,
        _count: { select: { questions: true } }
      },
      orderBy: { name: 'asc' }
    });

    return NextResponse.json({ packages, sets });
  } catch (err) {
    console.error('Error fetching packages and sets:', err);
    return NextResponse.json({ error: 'Failed to fetch packages' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const { session, errorResponse } = await requireInstituteOrAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const {
      action,
      packageName,
      setName,
      packageId,
      setId,
      duration = 3000,
      setType = 'UBT',
      creatorInstituteId = null,
      creatorInstituteName = null,
      isPrivate = null,
      isPublished = null,
      description = ''
    } = body;

    const isAdmin = session?.role === ROLES.ADMIN;

    // 1. CREATE PACKAGE
    if (action === 'create_package') {
      if (!packageName) return NextResponse.json({ error: 'Package name is required' }, { status: 400 });

      const finalIsPrivate = isPrivate !== null ? isPrivate : !isAdmin;
      const finalIsPublished = isPublished !== null ? isPublished : isAdmin;

      // Anti-spoofing: Non-admins can only create packages for their own institute
      const resolvedInstId = isAdmin ? (creatorInstituteId || null) : await resolveSessionInstId(session);
      const finalInstId = resolvedInstId;
      const finalInstName = isAdmin ? (creatorInstituteName || 'Super Admin') : (session?.name || 'Institute');

      const created = await prisma.examPackage.create({
        data: {
          name: packageName,
          description: description || null,
          creatorInstituteId: finalInstId,
          creatorInstituteName: finalInstName,
          isPrivate: finalIsPrivate,
          isPublished: finalIsPublished
        }
      });
      return NextResponse.json({ success: true, package: created });
    }

    // 2. CREATE SET (For Institute's private bucket or Super Admin)
    if (action === 'create_set') {
      if (!setName) return NextResponse.json({ error: 'Set name is required' }, { status: 400 });

      const finalIsPrivate = isPrivate !== null ? isPrivate : !isAdmin;
      const finalIsPublished = isPublished !== null ? isPublished : isAdmin;
      const finalIsFree = Boolean(body.isFree);

      // Anti-spoofing: Non-admins can only create sets for their own institute
      const resolvedInstId = isAdmin ? (creatorInstituteId || null) : await resolveSessionInstId(session);
      const finalInstId = resolvedInstId;
      const finalInstName = isAdmin ? (creatorInstituteName || 'Super Admin') : (session?.name || 'Institute');

      const created = await prisma.examSet.create({
        data: {
          name: setName.trim().toUpperCase(),
          packageName: packageName || null,
          packageId: packageId || null,
          duration: Number(duration) || 3000,
          setType: setType || 'UBT',
          creatorInstituteId: finalInstId,
          creatorInstituteName: finalInstName,
          isPrivate: finalIsPrivate,
          isPublished: finalIsPublished,
          isFree: finalIsFree
        }
      });
      return NextResponse.json({ success: true, set: created });
    }

    // 3. TOGGLE PUBLISH SET (SUPER ADMIN EXCLUSIVE AUTHORITY)
    if (action === 'toggle_publish_set') {
      if (!isAdmin) {
        return NextResponse.json(
          { error: 'Forbidden. Only Super Admin has authority to publish questions/sets for other institutes.' },
          { status: 403 }
        );
      }

      if (!setId && !setName) {
        return NextResponse.json({ error: 'Set ID or Set Name is required' }, { status: 400 });
      }

      let targetSet = null;
      if (setId) {
        targetSet = await prisma.examSet.findUnique({ where: { id: setId } });
      }
      if (!targetSet && setName) {
        targetSet = await prisma.examSet.findFirst({
          where: { name: setName.trim().toUpperCase() }
        });
      }

      const newPublishedState = isPublished !== undefined ? Boolean(isPublished) : (targetSet ? !targetSet.isPublished : true);

      let updated;
      if (targetSet) {
        updated = await prisma.examSet.update({
          where: { id: targetSet.id },
          data: {
            isPublished: newPublishedState,
            isPrivate: !newPublishedState
          }
        });
      } else {
        updated = await prisma.examSet.create({
          data: {
            name: (setName || setId).trim().toUpperCase(),
            packageName: packageName || 'Full Set UBT',
            duration: Number(duration) || 3000,
            setType: setType || 'UBT',
            creatorInstituteId: creatorInstituteId || null,
            creatorInstituteName: creatorInstituteName || 'Institute',
            isPublished: newPublishedState,
            isPrivate: !newPublishedState,
            isFree: Boolean(body.isFree)
          }
        });
      }

      return NextResponse.json({
        success: true,
        message: newPublishedState
          ? `Set "${updated.name}" is now PUBLISHED and accessible to all institutes.`
          : `Set "${updated.name}" is now UNPUBLISHED (private to creator institute).`,
        set: updated
      });
    }

    // 3b. TOGGLE FREE SET (SUPER ADMIN EXCLUSIVE AUTHORITY)
    if (action === 'toggle_free_set') {
      if (!isAdmin) {
        return NextResponse.json(
          { error: 'Forbidden. Only Super Admin has authority to designate sets as Free.' },
          { status: 403 }
        );
      }

      if (!setId && !setName) {
        return NextResponse.json({ error: 'Set ID or Set Name is required' }, { status: 400 });
      }

      let targetSet = null;
      if (setId) {
        targetSet = await prisma.examSet.findUnique({ where: { id: setId } });
      }
      if (!targetSet && setName) {
        targetSet = await prisma.examSet.findFirst({
          where: { name: setName.trim().toUpperCase() }
        });
      }

      const newFreeState = body.isFree !== undefined ? Boolean(body.isFree) : (targetSet ? !targetSet.isFree : true);

      let updated;
      if (targetSet) {
        updated = await prisma.examSet.update({
          where: { id: targetSet.id },
          data: {
            isFree: newFreeState
          }
        });
      } else {
        updated = await prisma.examSet.create({
          data: {
            name: (setName || setId).trim().toUpperCase(),
            packageName: packageName || 'Full Set UBT',
            duration: Number(duration) || 3000,
            setType: setType || 'UBT',
            creatorInstituteId: creatorInstituteId || null,
            creatorInstituteName: creatorInstituteName || 'Super Admin',
            isPublished: true,
            isPrivate: false,
            isFree: newFreeState
          }
        });
      }

      return NextResponse.json({
        success: true,
        message: newFreeState
          ? `Set "${updated.name}" is now FREE for all students.`
          : `Set "${updated.name}" is now PAID (enrolled/purchased only).`,
        set: updated
      });
    }

    // 4. DELETE SET (IDOR Protected)
    if (action === 'delete_set') {
      if (!setId) return NextResponse.json({ error: 'Set ID is required' }, { status: 400 });

      const targetSet = await prisma.examSet.findUnique({ where: { id: setId } });
      if (!targetSet) {
        return NextResponse.json({ error: 'Exam Set not found' }, { status: 404 });
      }

      // Non-admins can ONLY delete exam sets that belong to their own institute
      if (!isAdmin && (!targetSet.creatorInstituteId || targetSet.creatorInstituteId !== session?.instituteId)) {
        return NextResponse.json({
          error: 'Forbidden: You do not have permission to delete this Exam Set.'
        }, { status: 403 });
      }

      await prisma.examSet.delete({ where: { id: setId } });
      return NextResponse.json({ success: true, message: 'Exam set deleted successfully' });
    }

    // 5. DELETE PACKAGE (IDOR Protected)
    if (action === 'delete_package') {
      if (!packageId) return NextResponse.json({ error: 'Package ID is required' }, { status: 400 });

      const targetPkg = await prisma.examPackage.findUnique({ where: { id: packageId } });
      if (!targetPkg) {
        return NextResponse.json({ error: 'Package not found' }, { status: 404 });
      }

      // Non-admins can ONLY delete packages that belong to their own institute
      if (!isAdmin && (!targetPkg.creatorInstituteId || targetPkg.creatorInstituteId !== session?.instituteId)) {
        return NextResponse.json({
          error: 'Forbidden: You do not have permission to delete this Package.'
        }, { status: 403 });
      }

      await prisma.examPackage.delete({ where: { id: packageId } });
      return NextResponse.json({ success: true, message: 'Package deleted successfully' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('Error in package/set action:', err);
    return NextResponse.json({ error: 'Failed to process request: ' + err.message }, { status: 500 });
  }
}
