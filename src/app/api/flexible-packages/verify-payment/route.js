import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { ROLES } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

/**
 * Server-side payment verification for Paid Flexible Package Assignments.
 * Reuses existing PaymentTransaction records (eSewa / verified transactions)
 * without modifying any existing eSewa verification logic.
 */
export async function POST(req) {
  try {
    const session = await getSessionUser(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { assignmentId, transactionId } = body;

    if (!assignmentId || !transactionId) {
      return NextResponse.json({ error: 'assignmentId and transactionId are required' }, { status: 400 });
    }

    const assignment = await prisma.flexiblePackageAssignment.findUnique({
      where: { id: Number(assignmentId) },
      include: { package: true }
    });

    if (!assignment) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
    }

    // Access check: only Main Admin or the target institute/student can verify
    const isAdmin = session.role === ROLES.ADMIN;
    const isTargetInstitute = (session.role === ROLES.INSTITUTE || session.role === ROLES.STAFF) && assignment.targetType === 'INSTITUTE' && assignment.instituteId === session.instituteId;
    const isTargetStudent = assignment.targetType === 'STUDENT' && assignment.studentId === session.id;

    if (!isAdmin && !isTargetInstitute && !isTargetStudent) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Verify against existing PaymentTransaction table on server-side
    const tx = await prisma.paymentTransaction.findFirst({
      where: {
        OR: [
          { transactionUuid: String(transactionId) },
          { refId: String(transactionId) }
        ]
      }
    });

    if (!tx || (tx.status !== 'COMPLETE' && tx.status !== 'VERIFIED' && tx.status !== 'SUCCESS')) {
      return NextResponse.json(
        { error: 'Payment not verified. Package remains locked for pending, failed, or unverified transactions.' },
        { status: 402 }
      );
    }

    if (Number(tx.amount || 0) < Number(assignment.package.priceNpr || 0)) {
      return NextResponse.json(
        { error: 'Verified payment amount is less than package price.' },
        { status: 402 }
      );
    }

    const unlocked = await prisma.flexiblePackageAssignment.update({
      where: { id: assignment.id },
      data: {
        paymentStatus: 'VERIFIED',
        transactionId: String(transactionId),
        amountPaid: Number(tx.amount || assignment.package.priceNpr || 0),
        isActive: true
      },
      include: { package: true }
    });

    return NextResponse.json({ success: true, assignment: unlocked });
  } catch (err) {
    console.error('POST /api/flexible-packages/verify-payment error:', err);
    return NextResponse.json({ error: 'Failed to verify package payment' }, { status: 500 });
  }
}
