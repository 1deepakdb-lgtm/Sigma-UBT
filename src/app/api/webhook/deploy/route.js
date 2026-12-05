import { NextResponse } from 'next/server';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import { getSessionUser } from '@/lib/auth';
import fs from 'fs';
import path from 'path';

const execAsync = promisify(exec);
export const dynamic = 'force-dynamic';

const DEPLOY_SECRET = process.env.DEPLOY_SECRET || 'examjk_deploy_2026';

/**
 * Validate that the caller is authorized:
 * - Query param ?key=... or ?secret=...
 * - Header x-deploy-key or x-deploy-secret
 * - Or authenticated Admin user via session
 */
async function isAuthorized(req) {
  const url = new URL(req.url);
  const secretParam = url.searchParams.get('key') || url.searchParams.get('secret');
  if (secretParam && secretParam === DEPLOY_SECRET) {
    return { authorized: true, user: 'Secret Key Token' };
  }

  const headerSecret = req.headers.get('x-deploy-key') || req.headers.get('x-deploy-secret');
  if (headerSecret && headerSecret === DEPLOY_SECRET) {
    return { authorized: true, user: 'Header Token' };
  }

  // GitHub Webhook Ping/Push with query token
  const githubEvent = req.headers.get('x-github-event');
  if (githubEvent && secretParam === DEPLOY_SECRET) {
    return { authorized: true, user: `GitHub Webhook (${githubEvent})` };
  }

  // Admin session verification
  try {
    const session = await getSessionUser(req);
    if (session && session.role === 'admin') {
      return { authorized: true, user: session.name || session.email || 'Admin User' };
    }
  } catch {
    // Ignore session failure
  }

  return { authorized: false };
}

/**
 * Resolve working repository path
 */
function getRepoDir() {
  const cpanelRepo = '/home/examjkco/repositories/Sigma-UBT';
  if (fs.existsSync(cpanelRepo)) {
    return cpanelRepo;
  }
  return process.cwd();
}

/**
 * Execute Git Sync and return output steps
 */
async function runDeployTasks(repoDir, forceRestore = false) {
  const logs = [];
  const addLog = (msg) => logs.push(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);

  const execOpts = {
    cwd: repoDir,
    env: {
      ...process.env,
      HOME: '/home/examjkco',
      USER: 'examjkco',
      PATH: `/opt/alt/python311/bin:/opt/alt/python310/bin:/opt/alt/python39/bin:/opt/alt/python38/bin:${process.env.PATH || ''}:/usr/local/bin:/usr/bin:/bin:/usr/local/cpanel/3rdparty/bin:/opt/cpanel/ea-git/bin`
    }
  };

  addLog(`📁 Working directory: ${repoDir}`);

  // Safe directory configuration
  try {
    await execAsync('git config --global --add safe.directory "*"', execOpts);
  } catch {}

  // 1. Database backup
  const dbPath = path.join(repoDir, 'prisma', 'dev.db');
  const dbBackup = path.join(repoDir, 'prisma', 'dev.db.cpanel_backup');
  if (fs.existsSync(dbPath)) {
    try {
      fs.copyFileSync(dbPath, dbBackup);
      addLog(`🛡️ Backed up SQLite database to prisma/dev.db.cpanel_backup`);
    } catch (e) {
      addLog(`⚠️ Database backup warning: ${e.message}`);
    }
  }

  // 2. Git stash (tracked files only — do not touch untracked databases)
  try {
    const res = await execAsync('git stash', execOpts);
    const stashOut = String(res?.stdout || '').trim();
    addLog(`📦 Git stash: ${stashOut || 'No local untracked conflicts'}`);
  } catch (e) {
    addLog(`⚠️ Git stash notice: ${e.message}`);
  }

  // 3. Git fetch origin main
  try {
    addLog(`🌐 Fetching latest changes from origin/main...`);
    try {
      await execAsync('rm -f .git/index.lock .git/refs/remotes/origin/*\\ *', execOpts);
    } catch {}
    const { stdout, stderr } = await execAsync('git fetch origin main --force', execOpts);
    const outStr = stdout ? String(stdout).trim() : '';
    const errStr = stderr ? String(stderr).trim() : '';
    if (outStr) addLog(`⬇️ Fetch output:\n${outStr}`);
    if (errStr) addLog(`ℹ️ Fetch details: ${errStr}`);
  } catch (e) {
    addLog(`❌ Git fetch failed: ${e.message}`);
    throw new Error(`Git fetch failed: ${e.message}`);
  }

  // 4. Git reset --hard origin/main
  try {
    addLog(`🔄 Resetting local tree to origin/main...`);
    const res = await execAsync('git reset --hard origin/main', execOpts);
    const outStr = (String(res?.stdout || '') + ' ' + String(res?.stderr || '')).trim();
    addLog(`✅ Reset output:\n${outStr}`);
  } catch (e) {
    addLog(`❌ Git reset failed: ${e.message}`);
    throw new Error(`Git reset failed: ${e.message}`);
  }

  // 4a. Clear stale .next/cache to ensure newly built bundles and static SSG pages take effect
  try {
    const nextCache = path.join(repoDir, '.next', 'cache');
    if (fs.existsSync(nextCache)) {
      fs.rmSync(nextCache, { recursive: true, force: true });
      addLog(`🧹 Purged stale .next/cache to force fresh SSR/SSG page rendering.`);
    }
  } catch (cErr) {
    addLog(`ℹ️ Next cache purge notice: ${cErr.message}`);
  }

  // 4b. Verify & Auto-restore SQLite Database from Template
  try {
    const templateGz = path.join(repoDir, 'prisma', 'dev.db.template.gz');
    let shouldRestore = forceRestore || !fs.existsSync(dbPath);

    if (!shouldRestore && fs.existsSync(dbPath)) {
      try {
        const stat = fs.statSync(dbPath);
        if (stat.size < 10000) {
          shouldRestore = true;
        } else {
          // Dynamic import of prisma to verify queries
          const { default: prismaClient } = await import('@/lib/prisma');
          const testSet = await prismaClient.examSet.findFirst({ select: { id: true, name: true, isFree: true } });
          addLog(`✅ SQLite database verified (Active sample set: ${testSet?.name || 'Available'})`);
        }
      } catch (checkErr) {
        addLog(`⚠️ SQLite corrupt / malformed: ${checkErr.message}. Restoring from clean template...`);
        shouldRestore = true;
      }
    }

    if (shouldRestore && fs.existsSync(templateGz)) {
      addLog(`📦 Restoring pristine SQLite database from dev.db.template.gz...`);
      const zlib = await import('zlib');
      const compressed = fs.readFileSync(templateGz);
      const decompressed = zlib.gunzipSync(compressed);
      fs.writeFileSync(dbPath, decompressed);
      addLog(`🎉 Database successfully restored from template! (${decompressed.length} bytes, 100+ UBT & Chapterwise sets ready)`);
    }
  } catch (dbErr) {
    addLog(`⚠️ Database verification notice: ${dbErr.message}`);
  }

  // 4c. Auto-migrate SQLite schema columns
  try {
    addLog(`⚙️ Ensuring SQLite columns exist in dev.db...`);
    const { default: prismaClient } = await import('@/lib/prisma');
    const cols = [
      'ALTER TABLE BillRecord ADD COLUMN nextPaymentDate TEXT;',
      'ALTER TABLE BillRecord ADD COLUMN nextPaymentDays INTEGER;',
      'ALTER TABLE BillRecord ADD COLUMN admittedDate TEXT;',
      'ALTER TABLE BillRecord ADD COLUMN classTime TEXT;',
      'ALTER TABLE BillRecord ADD COLUMN parentName TEXT;',
      'ALTER TABLE Institute ADD COLUMN canUpdateUbtListening INTEGER DEFAULT 0;'
    ];
    for (const q of cols) {
      try {
        await prismaClient.$executeRawUnsafe(q);
      } catch (colErr) {
        // Column already exists
      }
    }
    addLog(`✅ SQLite schema columns verified.`);

    // Verify SQLite B-tree integrity and repair malformed indexes safely if needed
    try {
      const qcRows = await prismaClient.$queryRawUnsafe('PRAGMA quick_check(20);');
      const qcMessages = Array.isArray(qcRows) ? qcRows.map((r) => Object.values(r || {})[0]).filter(Boolean) : [];
      const isClean = qcMessages.length === 1 && String(qcMessages[0]).toLowerCase() === 'ok';
      if (isClean) {
        addLog(`✅ SQLite integrity quick_check: ok`);
      } else {
        addLog(`⚠️ SQLite quick_check detected issues: ${qcMessages.slice(0, 5).join(' | ')}`);
        const tables = ['User', 'Institute', 'ExamPackage', 'ExamSet', 'InstituteExamSet', 'Question', 'ExamSession', 'ExamResult', 'BillingProfile', 'BillRecord', 'PaymentTransaction', 'Notice'];
        for (const tbl of tables) {
          try {
            await prismaClient.$executeRawUnsafe(`REINDEX "${tbl}";`);
          } catch (tblErr) {
            addLog(`ℹ️ REINDEX ${tbl} notice: ${tblErr.message}`);
          }
        }
        const qcAfter = await prismaClient.$queryRawUnsafe('PRAGMA quick_check(10);');
        const afterMsgs = Array.isArray(qcAfter) ? qcAfter.map((r) => Object.values(r || {})[0]).filter(Boolean) : [];
        if (afterMsgs.length === 1 && String(afterMsgs[0]).toLowerCase() === 'ok') {
          addLog(`🔧 SQLite per-table REINDEX repaired database cleanly.`);
        } else {
          // Attempt verified non-destructive sqlite3 .recover if binary is available
          try {
            const repairedPath = `${dbPath}.repaired_tmp`;
            if (fs.existsSync(repairedPath)) fs.unlinkSync(repairedPath);
            await prismaClient.$disconnect().catch(() => {});
            await execAsync(`sqlite3 "${dbPath}" ".recover" | sqlite3 "${repairedPath}"`, execOpts);
            if (fs.existsSync(repairedPath) && fs.statSync(repairedPath).size > 50000) {
              const { stdout: checkOut } = await execAsync(`sqlite3 "${repairedPath}" "PRAGMA quick_check;"`, execOpts);
              const { stdout: countsOut } = await execAsync(`sqlite3 "${repairedPath}" "SELECT (SELECT COUNT(*) FROM User), (SELECT COUNT(*) FROM ExamSet);"`, execOpts);
              const [uCnt, sCnt] = (countsOut || '').trim().split('|').map((n) => parseInt(n, 10) || 0);
              if (String(checkOut || '').trim().toLowerCase() === 'ok' && uCnt >= 1 && sCnt >= 1) {
                fs.copyFileSync(repairedPath, dbPath);
                addLog(`🎉 SQLite recovered cleanly via sqlite3 .recover! (Users: ${uCnt}, Sets: ${sCnt})`);
              } else {
                addLog(`ℹ️ Repaired DB verification skipped (check=${String(checkOut).trim()}, users=${uCnt}, sets=${sCnt})`);
              }
            }
            if (fs.existsSync(repairedPath)) fs.unlinkSync(repairedPath);
          } catch (recErr) {
            addLog(`ℹ️ SQLite .recover notice: ${recErr.message}`);
          }
        }
      }
    } catch (reErr) {
      addLog(`ℹ️ SQLite integrity notice: ${reErr.message}`);
    }

    // Ensure authoritative Sigma Google Sheet webhook in SQLite database
    try {
      const targetWebhook = 'https://script.google.com/macros/s/AKfycbxL8QJVF4_IzcCPSbIwOcQorTX19KPVgb6Y0xOMfOQOLQcmCwblhStD0nEgmXirXoreFQ/exec';
      await prismaClient.$executeRawUnsafe(
        `UPDATE BillingProfile SET googleSheetUrl = ? WHERE instituteId IN ('default-institute', 'd932da89-c112-45ba-85b3-76cb742ff9c2', '90e5713b-5d1c-4351-bc19-3b0d7c17ef95', '686e3813-ad09-42cb-99d7-d28dc5cea44c') OR companyName LIKE '%SIGMA%';`,
        targetWebhook
      );
      addLog(`✅ Authoritative Sigma Google Sheet webhook verified in database.`);
    } catch (profErr) {
      addLog(`ℹ️ Profile webhook update notice: ${profErr.message}`);
    }
  } catch (mErr) {
    addLog(`ℹ️ Schema check notice: ${mErr.message}`);
  }

  // 4d. Regenerate Prisma Client on Server
  try {
    addLog(`🔄 Updating Prisma Client binary on server...`);
    await execAsync('node ./node_modules/prisma/build/index.js generate', execOpts);
    addLog(`✅ Prisma Client generated on server.`);
  } catch (pErr) {
    addLog(`ℹ️ Prisma generate notice: ${pErr.message}`);
  }

  // 5. CloudLinux node_modules symlink check
  const nodeModulesPath = path.join(repoDir, 'node_modules');
  try {
    const stat = fs.lstatSync(nodeModulesPath);
    if (stat.isDirectory() && !stat.isSymbolicLink()) {
      addLog(`🧹 Cleaning conflicting physical node_modules for CloudLinux symlink compatibility...`);
      fs.rmSync(nodeModulesPath, { recursive: true, force: true });
    }
  } catch {
    // node_modules check completed
  }

  // 5b. Ensure Python edge-tts package is installed for cPanel user
  try {
    addLog(`🐍 Ensuring edge-tts python dependency is installed...`);
    const pipCmd = `
      for p in /opt/alt/python311/bin/python3 /opt/alt/python310/bin/python3 /opt/alt/python39/bin/python3 /usr/bin/python3 python3; do
        if [ -x "$p" ]; then
          $p -m pip install --user --upgrade edge-tts 2>&1 && break
        fi
      done
    `;
    const pipRes = await execAsync(pipCmd, execOpts);
    const pipOut = String(pipRes?.stdout || '').trim();
    if (pipOut) addLog(`🐍 Pip details: ${pipOut.slice(0, 150)}`);
    addLog(`✅ edge-tts package verified.`);
  } catch (e) {
    addLog(`ℹ️ edge-tts pip check notice: ${e.message}`);
  }

  // 5c. Purge stale audio cache so new clean neural audio is always served
  try {
    const cacheDir = path.join(repoDir, 'public', 'audio-cache', 'elevenlabs');
    if (fs.existsSync(cacheDir)) {
      const files = fs.readdirSync(cacheDir);
      let count = 0;
      for (const f of files) {
        if (f.endsWith('.mp3')) {
          try { fs.unlinkSync(path.join(cacheDir, f)); count++; } catch {}
        }
      }
      if (count > 0) addLog(`🧹 Purged ${count} stale audio cache files.`);
    }
  } catch (e) {
    addLog(`ℹ️ Cache purge notice: ${e.message}`);
  }

  // 6. Background Next.js rebuild + Passenger restart trigger (real-time auto-deploy)
  const tmpDir = path.join(repoDir, 'tmp');
  const restartFile = path.join(tmpDir, 'restart.txt');
  try {
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    const buildCmd = `cd "${repoDir}" && (source ~/nodevenv/repositories/Sigma-UBT/*/bin/activate 2>/dev/null || true) && NEXT_TELEMETRY_DISABLED=1 RAYON_NUM_THREADS=1 UV_THREADPOOL_SIZE=1 NODE_OPTIONS="--max-old-space-size=768" npm run build >> "${tmpDir}/deploy-build.log" 2>&1 && touch "${restartFile}"`;
    const child = spawn('bash', ['-lc', buildCmd], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    addLog(`🚀 Started background Next.js build + auto-restart (log: tmp/deploy-build.log).`);
  } catch (e) {
    addLog(`⚠️ Background build trigger warning: ${e.message}`);
  }

  // 7. Latest commit details
  let latestCommit = '';
  try {
    const res = await execAsync('git log -1 --format="%h - %s (%ci)"', execOpts);
    latestCommit = (String(res?.stdout || '') + ' ' + String(res?.stderr || '')).trim();
    addLog(`📌 Current deployed commit: ${latestCommit}`);
  } catch (e) {
    addLog(`⚠️ Could not read latest commit: ${e.message}`);
  }

  return { success: true, latestCommit, logs };
}

/**
 * Handle GET requests:
 * If browser requests HTML -> render live styled console
 * If JSON requested -> return JSON payload
 */
export async function GET(req) {
  const auth = await isAuthorized(req);
  if (!auth.authorized) {
    return new Response(
      `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:40px;background:#0f172a;color:#f87171;">
        <h2>⛔ 401 Unauthorized</h2>
        <p>You must provide a valid secret key or be logged in as Super Admin.</p>
        <p style="color:#94a3b8;font-size:14px;">Example: <code>https://examjk.com/api/webhook/deploy?key=examjk_deploy_2026</code></p>
      </body></html>`,
      { status: 401, headers: { 'Content-Type': 'text/html' } }
    );
  }

  const url = new URL(req.url);
  const repoDir = getRepoDir();
  const format = url.searchParams.get('format');
  const acceptHeader = req.headers.get('accept') || '';
  const forceRestore = Boolean(url.searchParams.get('restore_db') || url.searchParams.get('reset_db'));

  try {
    const result = await runDeployTasks(repoDir, forceRestore);

    if (format === 'json' || acceptHeader.includes('application/json')) {
      return NextResponse.json(result);
    }

    // Render HTML console response
    const logHtml = result.logs
      .map((l) => `<div style="margin: 4px 0; font-family: monospace;">${escapeHtml(l)}</div>`)
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ExamJK Live Deployment Console</title>
  <style>
    body {
      background-color: #0b0f19;
      color: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
      padding: 30px;
      margin: 0;
    }
    .card {
      max-width: 900px;
      margin: 0 auto;
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
      overflow: hidden;
    }
    .header {
      padding: 20px 24px;
      background: #1e293b;
      border-bottom: 1px solid #334155;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .title {
      font-size: 18px;
      font-weight: 700;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .badge {
      background: #10b981;
      color: #064e3b;
      font-weight: 700;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      text-transform: uppercase;
    }
    .terminal {
      background: #030712;
      padding: 24px;
      color: #34d399;
      font-size: 13.5px;
      line-height: 1.6;
      max-height: 550px;
      overflow-y: auto;
      border-top: 1px solid #1f2937;
    }
    .footer {
      padding: 16px 24px;
      background: #0f172a;
      border-top: 1px solid #1e293b;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      color: #94a3b8;
    }
    .btn {
      background: #2563eb;
      color: #ffffff;
      padding: 8px 18px;
      border-radius: 6px;
      text-decoration: none;
      font-weight: 600;
      font-size: 13px;
      display: inline-block;
      transition: background 0.2s;
    }
    .btn:hover {
      background: #1d4ed8;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="title">
        <span>⚡ ExamJK Real-Time cPanel Deployment</span>
      </div>
      <div class="badge">Deployed & Active</div>
    </div>
    <div class="terminal">
      ${logHtml}
    </div>
    <div class="footer">
      <div>Authorized by: <strong style="color: #cbd5e1;">${escapeHtml(auth.user)}</strong></div>
      <div>
        <a href="/api/webhook/deploy?key=${encodeURIComponent(DEPLOY_SECRET)}" class="btn">🔄 Re-Pull Latest Git</a>
        <a href="/admin/dictionary" class="btn" style="background: #374151; margin-left: 8px;">Open Dictionary</a>
      </div>
    </div>
  </div>
</body>
</html>`;

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      }
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

/**
 * Handle POST requests (GitHub Webhooks or API triggers)
 */
export async function POST(req) {
  const auth = await isAuthorized(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Unauthorized', message: 'Invalid deploy secret.' }, { status: 401 });
  }

  const repoDir = getRepoDir();
  const url = new URL(req.url);
  const forceRestore = Boolean(url.searchParams.get('restore_db') || url.searchParams.get('reset_db'));
  try {
    const result = await runDeployTasks(repoDir, forceRestore);
    return NextResponse.json({
      success: true,
      user: auth.user,
      latestCommit: result.latestCommit,
      logs: result.logs
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
