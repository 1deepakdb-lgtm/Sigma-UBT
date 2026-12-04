import fs from 'fs';
import path from 'path';

const PERMISSIONS_FILE = path.join(process.cwd(), 'data', 'ubt-listening-update-institutes.json');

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

/**
 * Check whether a particular institute is authorized by Super Admin
 * to save/update Q21-Q40 listening directly into UBT Exam Sets.
 * Defaults to false for all institutes unless explicitly granted by Super Admin.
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
 * Grant or revoke UBT Exam Set Listening Update authority for a particular institute.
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
