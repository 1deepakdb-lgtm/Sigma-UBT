import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/rbac';
import { sendEmail } from '@/lib/mailer';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    let cfg = {};
    try {
      const row = await prisma.systemSetting.findUnique({ where: { key: 'smtp_config' } });
      if (row?.value) cfg = JSON.parse(row.value);
    } catch (_) {}

    return NextResponse.json({
      smtpHost: cfg.smtpHost || process.env.SMTP_HOST || 'smtp.gmail.com',
      smtpPort: Number(cfg.smtpPort || process.env.SMTP_PORT || 465),
      smtpUser: cfg.smtpUser || process.env.SMTP_USER || process.env.GMAIL_USER || '',
      hasPassword: Boolean(cfg.smtpPass || process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD),
      smtpFrom: cfg.smtpFrom || process.env.SMTP_FROM || ''
    });
  } catch (err) {
    console.error('GET /api/admin/smtp-settings error:', err);
    return NextResponse.json({ error: 'Failed to load email settings' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json().catch(() => ({}));
    const smtpHost = String(body.smtpHost || 'smtp.gmail.com').trim();
    const smtpPort = Number(body.smtpPort || 465);
    const smtpUser = String(body.smtpUser || '').trim();
    const rawPass = String(body.smtpPass || '').trim();
    const smtpFrom = String(body.smtpFrom || smtpUser).trim();
    const testTo = String(body.testTo || '').trim();

    if (!smtpUser) {
      return NextResponse.json({ error: 'Sender Email is required.' }, { status: 400 });
    }

    let existingCfg = {};
    try {
      const row = await prisma.systemSetting.findUnique({ where: { key: 'smtp_config' } });
      if (row?.value) existingCfg = JSON.parse(row.value);
    } catch (_) {}

    // Keep existing password if password field was left blank when updating email/host
    const finalPass = rawPass
      ? (smtpHost.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass)
      : (existingCfg.smtpPass || process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '');

    if (!finalPass) {
      return NextResponse.json({ error: 'Email / App Password is required.' }, { status: 400 });
    }

    const nextCfg = {
      smtpHost,
      smtpPort,
      smtpUser,
      smtpPass: finalPass,
      smtpFrom: smtpFrom || smtpUser
    };

    await prisma.systemSetting.upsert({
      where: { key: 'smtp_config' },
      update: { value: JSON.stringify(nextCfg) },
      create: { key: 'smtp_config', value: JSON.stringify(nextCfg) }
    });

    if (testTo) {
      const testRes = await sendEmail({
        to: testTo,
        subject: 'ExamJK Email Configuration Test',
        html: `<div style="font-family:sans-serif;padding:20px;"><h3>ExamJK Email Working!</h3><p>Your separate sender email (<strong>${smtpUser}</strong>) is configured properly and ready to send Sign Up and Password Reset verification codes.</p></div>`
      });
      if (!testRes?.success) {
        return NextResponse.json({
          saved: true,
          testSuccess: false,
          error: `Settings saved, but test email failed: ${testRes?.error || 'Check SMTP host, email, or App Password.'}`
        }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        saved: true,
        testSuccess: true,
        message: `Email settings saved and test email sent to ${testTo}!`
      });
    }

    return NextResponse.json({
      success: true,
      saved: true,
      message: 'Sender Email & Password saved successfully!'
    });
  } catch (err) {
    console.error('POST /api/admin/smtp-settings error:', err);
    return NextResponse.json({ error: 'Failed to save email settings' }, { status: 500 });
  }
}
