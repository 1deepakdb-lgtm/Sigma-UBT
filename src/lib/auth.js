import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const JWT_SECRET_VALUE = (process.env.JWT_SECRET || 'sigma-ubt-production-secret-key-2026').trim();

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'sigma-ubt-production-secret-key-2026')) {
  console.warn('[SECURITY CRITICAL] JWT_SECRET is not configured with a secure random key. Generate one with `openssl rand -hex 32` and set it in your production .env file.');
}

const SECRET = new TextEncoder().encode(JWT_SECRET_VALUE);

export async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

export async function signToken(payload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(SECRET);
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload;
  } catch (err) {
    return null;
  }
}

export async function getSessionUser(req) {
  try {
    let cookieToken = null;
    let bearerToken = null;
    if (req) {
      cookieToken = req.cookies.get('sigma_session')?.value || req.cookies.get('sigma_token')?.value || null;
      const authHeader = req.headers.get('authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        bearerToken = authHeader.split(' ')[1] || null;
      }
    } else {
      // Server Component context
      const cookieStore = cookies();
      cookieToken = cookieStore.get('sigma_session')?.value || cookieStore.get('sigma_token')?.value || null;
    }

    if (bearerToken) {
      const bearerUser = await verifyToken(bearerToken);
      if (bearerUser) return bearerUser;
    }
    if (cookieToken) {
      const cookieUser = await verifyToken(cookieToken);
      if (cookieUser) return cookieUser;
    }
    return null;
  } catch (err) {
    return null;
  }
}
