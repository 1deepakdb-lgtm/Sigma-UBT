import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser, hashPassword, verifyPassword } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Self-service password change/reset for authenticated Student, Institute, Staff, or Admin users.
 */
export async function POST(req) {
  try {
    const session = await getSessionUser(req);
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized. Please log in again.' }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = String(body?.currentPassword || '');
    const newPassword = String(body?.newPassword || '');
    const confirmPassword = String(body?.confirmPassword || '');

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json({ error: 'Please fill in all password fields.' }, { status: 400 });
    }
    if (newPassword.length < 4) {
      return NextResponse.json({ error: 'New password must be at least 4 characters.' }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'New passwords do not match.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, username: true, role: true, passwordHash: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    let isCurrentValid = false;
    if (user.passwordHash && (user.passwordHash.startsWith('$2') || user.passwordHash.includes(':'))) {
      isCurrentValid = await verifyPassword(currentPassword, user.passwordHash);
    } else {
      isCurrentValid = user.passwordHash === currentPassword;
    }

    if (!isCurrentValid) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash }
    });

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully!'
    });
  } catch (err) {
    console.error('Self-service password change error:', err);
    return NextResponse.json({ error: 'Failed to update password. Please try again.' }, { status: 500 });
  }
}
