import { spawn } from 'child_process';
import tls from 'tls';
import prisma from '@/lib/prisma';

/**
 * Zero-dependency SMTP over TLS (port 465) sender using Node's built-in `tls` module.
 */
function sendSmtpTls({ host, port = 465, user, pass, from, to, subject, html }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch (_) {}
      resolve(res);
    };

    const socket = tls.connect({ host, port: Number(port) || 465, rejectUnauthorized: false }, () => {});
    socket.setEncoding('utf8');
    socket.setTimeout(12000, () => finish({ success: false, error: 'SMTP connection timed out' }));

    let buffer = '';
    let step = 0;

    const sendLine = (line) => {
      socket.write(line + '\r\n');
    };

    const b64 = (s) => Buffer.from(String(s), 'utf8').toString('base64');

    const safeHtml = String(html || '').replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
    const msgId = `<msg-${Date.now()}-${Math.random().toString(36).slice(2)}@examjk.com>`;
    const msgData = [
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: ${msgId}`,
      `From: "ExamJK Security" <${from}>`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=UTF-8`,
      ``,
      safeHtml,
      `.`
    ].join('\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line || /^\d{3}-/.test(line)) continue;
        const code = parseInt(line.slice(0, 3), 10);
        if (isNaN(code)) continue;
        if (code >= 400) {
          return finish({ success: false, error: `SMTP error ${code}: ${line}` });
        }
        if (step === 0 && code === 220) {
          step = 1;
          sendLine(`EHLO examjk.com`);
        } else if (step === 1 && code === 250) {
          step = 2;
          sendLine(`AUTH LOGIN`);
        } else if (step === 2 && code === 334) {
          step = 3;
          sendLine(b64(user));
        } else if (step === 3 && code === 334) {
          step = 4;
          sendLine(b64(pass));
        } else if (step === 4 && code === 235) {
          step = 5;
          sendLine(`MAIL FROM:<${from}>`);
        } else if (step === 5 && code === 250) {
          step = 6;
          sendLine(`RCPT TO:<${to}>`);
        } else if (step === 6 && (code === 250 || code === 251)) {
          step = 7;
          sendLine(`DATA`);
        } else if (step === 7 && code === 354) {
          step = 8;
          socket.write(msgData + '\r\n');
        } else if (step === 8 && code === 250) {
          step = 9;
          sendLine(`QUIT`);
          return finish({ success: true, method: 'smtp_tls' });
        }
      }
    });

    socket.on('error', (err) => finish({ success: false, error: err.message }));
  });
}

/**
 * Send an HTML email via DB-configured SMTP (`SystemSetting.smtp_config`), `.env` SMTP, or local sendmail fallback.
 */
export async function sendEmail({ to, subject, html }) {
  let dbCfg = {};
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key: 'smtp_config' } });
    if (row?.value) dbCfg = JSON.parse(row.value);
  } catch (_) {}

  const smtpUser = dbCfg.smtpUser || process.env.SMTP_USER || process.env.GMAIL_USER || '';
  const smtpPass = dbCfg.smtpPass || process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '';
  const smtpHost = dbCfg.smtpHost || process.env.SMTP_HOST || (smtpUser ? 'smtp.gmail.com' : '');
  const smtpPort = Number(dbCfg.smtpPort || process.env.SMTP_PORT || 465);
  const fromAddr = dbCfg.smtpFrom || process.env.SMTP_FROM || process.env.MAIL_FROM || smtpUser || 'noreply@examjk.com';

  if (smtpHost && smtpUser && smtpPass) {
    const smtpRes = await sendSmtpTls({
      host: smtpHost,
      port: smtpPort,
      user: smtpUser,
      pass: smtpPass,
      from: fromAddr,
      to,
      subject,
      html
    });
    if (smtpRes.success) return smtpRes;
    console.warn('SMTP TLS delivery failed, trying sendmail fallback:', smtpRes.error);
  }

  return new Promise((resolve) => {
    try {
      const mailContent = [
        `From: "ExamJK Security" <${fromAddr}>`,
        `To: <${to}>`,
        `Subject: ${subject}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        html
      ].join('\r\n');

      const proc = spawn('/usr/sbin/sendmail', ['-t', '-i', to]);
      proc.stdin.write(mailContent);
      proc.stdin.end();

      proc.on('close', (exitCode) => {
        if (exitCode === 0) {
          resolve({ success: true, method: 'sendmail' });
        } else {
          resolve({ success: false, error: `sendmail exited with code ${exitCode}` });
        }
      });

      proc.on('error', (err) => {
        resolve({ success: false, error: err.message });
      });
    } catch (e) {
      resolve({ success: false, error: e.message });
    }
  });
}
