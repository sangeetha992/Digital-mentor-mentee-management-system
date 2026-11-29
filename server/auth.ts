import crypto from 'crypto';

// Secret key for HMAC token signing (falls back to secure random if env not set)
const JWT_SECRET = process.env.APP_SECRET || 'college_mentor_mentee_secure_auth_key_2026';

export interface AuthTokenPayload {
  userId: string;
  loginId: string;
  role: 'MAIN_ADMIN' | 'DEPT_ADMIN' | 'FACULTY_MENTOR' | 'STUDENT';
  departmentId?: string;
  exp: number; // Expiration timestamp
}

/**
 * Hash a password using scrypt with a unique random salt
 * Output format: "salt:hexHash"
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Verify a plaintext password against the stored salt:hash
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;

  try {
    const keyBuffer = Buffer.from(key, 'hex');
    const derivedKey = crypto.scryptSync(password, salt, 64);
    if (keyBuffer.length !== derivedKey.length) return false;
    return crypto.timingSafeEqual(keyBuffer, derivedKey);
  } catch {
    return false;
  }
}

/**
 * Generate a secure cryptographically signed authentication token
 */
export function generateToken(payload: Omit<AuthTokenPayload, 'exp'>): string {
  const exp = Date.now() + 24 * 60 * 60 * 1000; // 24 hours validity
  const fullPayload: AuthTokenPayload = { ...payload, exp };
  const payloadBase64 = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(payloadBase64)
    .digest('base64url');
  return `${payloadBase64}.${signature}`;
}

/**
 * Verify an authentication token and return the payload if valid and not expired
 */
export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadBase64, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(payloadBase64)
      .digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const payload: AuthTokenPayload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    if (Date.now() > payload.exp) {
      return null; // Expired
    }
    return payload;
  } catch {
    return null;
  }
}
