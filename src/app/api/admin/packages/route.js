import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstituteOrAdmin, ROLES } from '@/lib/rbac';
import { getSessionUser } from '@/lib/auth';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function getDeletedSetsFile() {
  const cpanelRoot = '/home/examjkco/repositories/Sigma-UBT';
  try {
    if (fs.existsSync(path.join(cpanelRoot, 'prisma', 'dev.db'))) {
      return path.join(cpanelRoot, 'data', 'deleted-exam-sets.json');
    }
  } catch (e) {}
  return path.join(process.cwd(), 'data', 'deleted-exam-sets.json');
}

function readDeletedSetNames() {
  try {
    const file = getDeletedSetsFile();
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8') || '[]');
    return Array.isArray(parsed) ? parsed.map((n) => String(n).trim().toUpperCase()).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

function recordDeletedSetName(name) {
  const upper = String(name || '').trim().toUpperCase();
  if (!upper) return;
  try {
    const file = getDeletedSetsFile();
    const dir = path.dirname(file);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const next = Array.from(new Set([...readDeletedSetNames(), upper]));
    fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf-8');
  } catch (e) {
    console.warn('[packages] Failed to record deleted set name:', e?.message);
  }
}

function unrecordDeletedSetName(name) {
  const upper = String(name || '').trim().toUpperCase();
  if (!upper) return;
  try {
    const file = getDeletedSetsFile();
    if (!fs.existsSync(file)) return;
    const next = readDeletedSetNames().filter((n) => n !== upper);
    fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf-8');
  } catch (e) {
    console.warn('[packages] Failed to unrecord deleted set name:', e?.message);
  }
}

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

    return NextResponse.json({ packages, sets, deletedSetNames: readDeletedSetNames() });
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
      unrecordDeletedSetName(setName);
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

    // 4. DELETE SET (IDOR Protected — permanently removes exam set and all linked data)
    if (action === 'delete_set') {
      if (!setId && !setName) {
        return NextResponse.json({ error: 'Set ID or Set Name is required' }, { status: 400 });
      }

      let targetSet = null;
      if (setId) {
        targetSet = await prisma.examSet.findUnique({ where: { id: setId } });
      }
      if (!targetSet && setName) {
        const cleanUpper = String(setName).trim().toUpperCase();
        targetSet = await prisma.examSet.findFirst({
          where: { OR: [{ name: String(setName).trim() }, { name: cleanUpper }] }
        });
        if (!targetSet) {
          const allSets = await prisma.examSet.findMany();
          targetSet = allSets.find((s) => String(s.name || '').trim().toUpperCase() === cleanUpper) || null;
        }
      }

      if (!targetSet) {
        if (isAdmin && setName) {
          recordDeletedSetName(setName);
          return NextResponse.json({
            success: true,
            deletedId: setId || null,
            deletedName: String(setName).trim().toUpperCase(),
            message: 'Exam set permanently removed.'
          });
        }
        return NextResponse.json({ error: 'Exam Set not found' }, { status: 404 });
      }

      // Non-admins can ONLY delete exam sets that belong to their own institute
      if (!isAdmin && (!targetSet.creatorInstituteId || targetSet.creatorInstituteId !== session?.instituteId)) {
        return NextResponse.json({
          error: 'Forbidden: You do not have permission to delete this Exam Set.'
        }, { status: 403 });
      }

      const safeRunDelete = async (label, tableName, op) => {
        try {
          await op();
          return true;
        } catch (err) {
          console.warn(`[packages/delete_set] ${label} initial error (${err?.message}), running REINDEX "${tableName}" and retrying...`);
          try {
            await prisma.$executeRawUnsafe(`REINDEX "${tableName}";`);
          } catch (reErr) {
            try { await prisma.$executeRawUnsafe('REINDEX;'); } catch (_) {}
          }
          try {
            await op();
            return true;
          } catch (retryErr) {
            console.warn(`[packages/delete_set] ${label} retry warning:`, retryErr?.message);
            return false;
          }
        }
      };

      try {
        await prisma.$executeRawUnsafe('PRAGMA foreign_keys = OFF;');
      } catch (e) {}
      try {
        await safeRunDelete('examResult', 'ExamResult', () => prisma.examResult.deleteMany({ where: { examSetId: targetSet.id } }));
        await safeRunDelete('examSession', 'ExamSession', () => prisma.examSession.deleteMany({ where: { examSetId: targetSet.id } }));
        await safeRunDelete('question', 'Question', () => prisma.question.deleteMany({ where: { examSetId: targetSet.id } }));
        await safeRunDelete('instituteExamSet', 'InstituteExamSet', () => prisma.instituteExamSet.deleteMany({ where: { examSetId: targetSet.id } }));

        const deletedViaPrisma = await safeRunDelete('examSet', 'ExamSet', () => prisma.examSet.delete({ where: { id: targetSet.id } }));
        if (!deletedViaPrisma) {
          await prisma.$executeRawUnsafe('DELETE FROM ExamSet WHERE id = ?;', targetSet.id);
        }
      } finally {
        try {
          await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
        } catch (e) {}
      }

      recordDeletedSetName(targetSet.name);
      return NextResponse.json({
        success: true,
        deletedId: targetSet.id,
        deletedName: targetSet.name,
        message: `Exam set "${targetSet.name}" and all its data deleted permanently.`
      });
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
