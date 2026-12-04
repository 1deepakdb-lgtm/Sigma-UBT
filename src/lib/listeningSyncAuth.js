import fs from 'fs';
import path from 'path';

function getRepoRoot() {
  const cpanelRoot = '/home/examjkco/repositories/Sigma-UBT';
  try {
    if (fs.existsSync(path.join(cpanelRoot, 'prisma', 'dev.db'))) {
      return cpanelRoot;
    }
  } catch (e) {}
  return process.cwd();
}

const PERMISSIONS_FILE = path.join(getRepoRoot(), 'data', 'ubt-listening-update-institutes.json');
let columnEnsured = false;

function readPermissionsData() {
  try {
    if (!fs.existsSync(PERMISSIONS_FILE)) {
      return { instituteIds: [], usernames: [] };
    }
    const raw = fs.readFileSync(PERMISSIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw || '{}');
    return {
      instituteIds: Array.isArray(parsed.instituteIds) ? parsed.instituteIds : [],
      usernames: Array.isArray(parsed.usernames) ? parsed.usernames : []
    };
  } catch (err) {
    console.warn('[listeningSyncAuth] Read warning:', err?.message);
    return { instituteIds: [], usernames: [] };
  }
}

function writePermissionsData(data) {
  try {
    const dir = path.dirname(PERMISSIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(
      PERMISSIONS_FILE,
      JSON.stringify(
        {
          instituteIds: Array.from(new Set(data.instituteIds || [])),
          usernames: Array.from(new Set((data.usernames || []).map((u) => String(u).trim().toLowerCase()).filter(Boolean)))
        },
        null,
        2
      ),
      'utf-8'
    );
    return true;
  } catch (err) {
    console.error('[listeningSyncAuth] Write error:', err?.message);
    return false;
  }
}

export async function ensureCanUpdateUbtListeningColumn(prisma) {
  if (columnEnsured || !prisma) return;
  try {
    await prisma.$executeRawUnsafe('ALTER TABLE Institute ADD COLUMN canUpdateUbtListening INTEGER DEFAULT 0;');
  } catch (e) {
    // Column already exists
  } finally {
    columnEnsured = true;
  }
}

/**
 * Sync check (JSON fallback) whether an institute is authorized by Super Admin
 * to save/update Q21-Q40 listening directly into UBT Exam Sets.
 */
export function isInstituteAuthorizedForUbtListening(instituteId, username = '') {
  if (!instituteId && !username) return false;
  const data = readPermissionsData();
  const cleanId = instituteId ? String(instituteId).trim() : '';
  const cleanUser = username ? String(username).trim().toLowerCase() : '';
  return Boolean(
    (cleanId && data.instituteIds.includes(cleanId)) ||
    (cleanUser && data.usernames.includes(cleanUser))
  );
}

/**
 * Grant or revoke UBT Exam Set Listening Update authority in JSON store.
 */
export function setInstituteUbtListeningAuthority(instituteId, username = '', allowed = false) {
  const data = readPermissionsData();
  const cleanId = instituteId ? String(instituteId).trim() : '';
  const cleanUser = username ? String(username).trim().toLowerCase() : '';

  let nextIds = data.instituteIds.filter((id) => id !== cleanId);
  let nextUsers = data.usernames.filter((u) => u !== cleanUser);

  if (allowed) {
    if (cleanId) nextIds.push(cleanId);
    if (cleanUser) nextUsers.push(cleanUser);
  }

  writePermissionsData({ instituteIds: nextIds, usernames: nextUsers });
  return Boolean(allowed);
}

/**
 * Authoritative DB + JSON check whether a particular institute has UBT Listening Update authority.
 */
export async function isInstituteAuthorizedForUbtListeningAsync(prisma, instituteId, username = '') {
  const cleanId = instituteId ? String(instituteId).trim() : '';
  const cleanUser = username ? String(username).trim().toLowerCase() : '';
  if (!cleanId && !cleanUser) return false;

  const jsonAllowed = isInstituteAuthorizedForUbtListening(cleanId, cleanUser);
  if (!prisma) return jsonAllowed;

  try {
    await ensureCanUpdateUbtListeningColumn(prisma);
    const clauses = [];
    const params = [];
    if (cleanId) {
      clauses.push('id = ?');
      params.push(cleanId);
    }
    if (cleanUser) {
      clauses.push('LOWER(TRIM(username)) = ?');
      params.push(cleanUser);
    }
    if (clauses.length > 0) {
      const rows = await prisma.$queryRawUnsafe(
        `SELECT id, canUpdateUbtListening FROM Institute WHERE ${clauses.join(' OR ')} LIMIT 1;`,
        ...params
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const dbAllowed = Number(rows[0]?.canUpdateUbtListening || 0) === 1;
        if (dbAllowed) return true;
        if (jsonAllowed && rows[0]?.id) {
          await prisma.$executeRawUnsafe(
            'UPDATE Institute SET canUpdateUbtListening = 1 WHERE id = ?;',
            rows[0].id
          ).catch(() => {});
          return true;
        }
        return false;
      }
    }
  } catch (err) {
    console.warn('[listeningSyncAuth] DB check fallback:', err?.message);
  }
  return jsonAllowed;
}

/**
 * Persist UBT Exam Set Listening Update authority in BOTH SQLite Institute table and JSON cache.
 */
export async function setInstituteUbtListeningAuthorityAsync(prisma, instituteId, username = '', allowed = false) {
  const flag = Boolean(allowed);
  setInstituteUbtListeningAuthority(instituteId, username, flag);

  const cleanId = instituteId ? String(instituteId).trim() : '';
  const cleanUser = username ? String(username).trim().toLowerCase() : '';
  if (!prisma || (!cleanId && !cleanUser)) return flag;

  try {
    await ensureCanUpdateUbtListeningColumn(prisma);
    const intFlag = flag ? 1 : 0;
    if (cleanId) {
      await prisma.$executeRawUnsafe(
        'UPDATE Institute SET canUpdateUbtListening = ? WHERE id = ?;',
        intFlag,
        cleanId
      );
    }
    if (cleanUser) {
      await prisma.$executeRawUnsafe(
        'UPDATE Institute SET canUpdateUbtListening = ? WHERE LOWER(TRIM(username)) = ?;',
        intFlag,
        cleanUser
      );
    }
  } catch (err) {
    console.warn('[listeningSyncAuth] DB write fallback:', err?.message);
  }
  return flag;
}

/**
 * Batch lookup of authorized institute IDs/usernames for Admin Institutes table.
 */
export async function getAuthorizedUbtListeningSets(prisma) {
  const data = readPermissionsData();
  const idSet = new Set(data.instituteIds.map((v) => String(v).trim()).filter(Boolean));
  const userSet = new Set(data.usernames.map((v) => String(v).trim().toLowerCase()).filter(Boolean));
  if (!prisma) return { idSet, userSet };

  try {
    await ensureCanUpdateUbtListeningColumn(prisma);
    const rows = await prisma.$queryRawUnsafe(
      'SELECT id, username FROM Institute WHERE canUpdateUbtListening = 1;'
    );
    if (Array.isArray(rows)) {
      for (const r of rows) {
        if (r?.id) idSet.add(String(r.id).trim());
        if (r?.username) userSet.add(String(r.username).trim().toLowerCase());
      }
    }
  } catch (err) {
    console.warn('[listeningSyncAuth] Batch read notice:', err?.message);
  }
  return { idSet, userSet };
}
