import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { requireRole } from '@/lib/rbac';

export async function POST(req) {
  try {
    const { session, errorResponse } = await requireRole(req, ['admin', 'institute', 'user', 'staff', 'student']);
    if (errorResponse) return errorResponse;

    const body = await req.json().catch(() => ({}));
    const { currentPassword, userId, password, instituteName } = body;

    const cleanUid = (userId || '').trim();
    const cleanPwd = (password || '').trim();
    const cleanCurr = (currentPassword || '').trim();

    if (!cleanUid || cleanUid.length < 3) {
      return NextResponse.json({ error: 'User ID must be at least 3 characters.' }, { status: 400 });
    }
    if (!/^[a-zA-Z0-9_.-]+$/.test(cleanUid)) {
      return NextResponse.json({ error: 'User ID can only contain letters, numbers, dots, hyphens, and underscores.' }, { status: 400 });
    }
    if (!cleanPwd || cleanPwd.length < 4) {
      return NextResponse.json({ error: 'Password / PIN must be at least 4 characters.' }, { status: 400 });
    }

    // Prevent IDOR: only Super Admin can target another institute by name/ID; institutes can only update their own
    let targetInst = null;
    if (session?.role === 'admin' && instituteName) {
      targetInst = await prisma.institute.findFirst({
        where: {
          OR: [
            { name: instituteName },
            { username: instituteName },
            { id: instituteName }
          ]
        }
      });
    } else if (session?.instituteId) {
      targetInst = await prisma.institute.findUnique({ where: { id: session.instituteId } });
    }

    if (!targetInst) {
      return NextResponse.json({ error: 'Target institute not found or unauthorized' }, { status: 403 });
    }

    // Authenticated institute/admin can reset credentials directly without currentPassword

    // Check for username collision only when a non-default custom User ID is being changed
    if (cleanUid && cleanUid.toLowerCase() !== 'admin') {
      const existingCollision = await prisma.user.findUnique({
        where: { username: cleanUid }
      });
      if (existingCollision && existingCollision.instituteId !== targetInst.id) {
        return NextResponse.json({ error: `User ID '${cleanUid}' is already taken by another account.` }, { status: 400 });
      }
    }

    // Securely hash the new password with bcrypt
    const hashed = await hashPassword(cleanPwd);

    const shouldUpdateUsername = Boolean(cleanUid && cleanUid.toLowerCase() !== 'admin');
    const updateData = shouldUpdateUsername
      ? { username: cleanUid, passwordHash: hashed }
      : { passwordHash: hashed };

    await prisma.user.updateMany({
      where: {
        instituteId: targetInst.id,
        role: 'institute'
      },
      data: updateData
    });

    // Also synchronize the institute record username only if a custom username was provided
    if (shouldUpdateUsername) {
      await prisma.institute.update({
        where: { id: targetInst.id },
        data: { username: cleanUid }
      }).catch(() => {});
    }

    console.log(`[SecurityAudit] Credentials successfully updated for institute: ${targetInst.name} (${targetInst.id}) by user: ${session.username || session.id}`);

    return NextResponse.json({
      success: true,
      message: 'Credentials updated successfully for both Billing and Manage Students.'
    });
  } catch (err) {
    console.error('Error in /api/institute/credentials:', err);
    return NextResponse.json({ error: 'Failed to update credentials' }, { status: 500 });
  }
}
