import crypto from 'crypto';
import bcrypt from 'bcryptjs';

// Ephemeral cryptographically random fallback secret if APP_SECRET is not set in environment.
// Never falls back to a predictable hardcoded string.
const EPHEMERAL_RUNTIME_SECRET = crypto.randomBytes(32).toString('hex');
const JWT_SECRET = process.env.APP_SECRET?.trim() || EPHEMERAL_RUNTIME_SECRET;

export type AllowedUserRole = 'FACULTY_MENTOR' | 'STUDENT';
export interface AuthTokenPayload {
  userId: string;
  loginId: string;
  role: AllowedUserRole;
  institutionId: string;
  institutionName?: string;
  departmentId?: string;
  isDemo?: boolean;
  exp: number; // Expiration timestamp
}

export interface ConfiguredInstitutionPasskey {
  institutionName: string;
  passkey: string;
}

/**
 * Hash a password using bcrypt (cost factor 12)
 */
export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 12);
}

/**
 * Verify a plaintext password against a stored bcrypt hash or legacy scrypt salt:hexHash
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) {
    return false;
  }

  // Modern bcrypt hashes ($2a$, $2b$, $2y$)
  if (storedHash.startsWith('$2')) {
    try {
      return bcrypt.compareSync(password, storedHash);
    } catch {
      return false;
    }
  }

  // Legacy scrypt hashes ("salt:hexHash") for existing database compatibility
  if (!storedHash.includes(':')) {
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

export function isLegacyPasswordHash(storedHash: string): boolean {
  return Boolean(storedHash && !storedHash.startsWith('$2'));
}

const STUDENT_PASS_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$';

/**
 * Generate a strong random initial password when faculty creates a student without specifying one
 */
export function generateInitialStudentPassword(length = 10): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += STUDENT_PASS_CHARS[bytes[i] % STUDENT_PASS_CHARS.length];
  }
  return out;
}

/**
 * Parse institution passkey configuration from server environment variables.
 * Never hardcodes or exposes any default passkeys.
 */
export function getConfiguredInstitutionPasskeys(): ConfiguredInstitutionPasskey[] {
  const entries: ConfiguredInstitutionPasskey[] = [];
  const rawMulti = process.env.INSTITUTION_PASSKEYS?.trim();

  if (rawMulti) {
    if (rawMulti.startsWith('{') || rawMulti.startsWith('[')) {
      try {
        const parsed = JSON.parse(rawMulti);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const instName = String(item?.institutionName || item?.institution || item?.name || '')
              .trim()
              .replace(/\s+/g, ' ');
            const passkey = String(item?.passkey || item?.key || '').trim();
            if (instName && passkey) {
              entries.push({ institutionName: instName, passkey });
            }
          }
        } else if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            const instName = String(k).trim().replace(/\s+/g, ' ');
            const passkey = String(v || '').trim();
            if (instName && passkey) {
              entries.push({ institutionName: instName, passkey });
            }
          }
        }
      } catch {
        // Fall through to delimited parsing below if JSON parse fails
      }
    }

    if (entries.length === 0) {
      const pairs = rawMulti.split(/[;\n]+/);
      for (const pair of pairs) {
        const idx = pair.indexOf('=');
        if (idx <= 0) continue;
        const instName = pair.slice(0, idx).trim().replace(/\s+/g, ' ');
        const passkey = pair.slice(idx + 1).trim();
        if (instName && passkey) {
          entries.push({ institutionName: instName, passkey });
        }
      }
    }
  }

  const singlePasskey = process.env.INSTITUTIONAL_FACULTY_PASSKEY?.trim();
  if (singlePasskey) {
    const defaultInstName =
      process.env.DEFAULT_INSTITUTION_NAME?.trim().replace(/\s+/g, ' ') || 'Primary Institution';
    entries.push({ institutionName: defaultInstName, passkey: singlePasskey });
  }

  return entries;
}

export function isPasskeyConfigured(): boolean {
  return getConfiguredInstitutionPasskeys().length > 0;
}

/**
 * Resolve the matching institution for a submitted faculty passkey using fixed-length HMAC timing-safe comparison.
 */
export function resolveInstitutionByPasskey(
  submittedPasskey: string
): { institutionName: string } | null {
  const cleanSubmitted = String(submittedPasskey || '').trim();
  const configured = getConfiguredInstitutionPasskeys();
  if (!cleanSubmitted || configured.length === 0) {
    return null;
  }

  const submittedDigest = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(cleanSubmitted)
    .digest();

  let matchedInstitution: string | null = null;
  for (const entry of configured) {
    const expectedDigest = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(entry.passkey)
      .digest();
    if (crypto.timingSafeEqual(submittedDigest, expectedDigest) && matchedInstitution === null) {
      matchedInstitution = entry.institutionName;
    }
  }

  return matchedInstitution ? { institutionName: matchedInstitution } : null;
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
    if (payload.role !== 'FACULTY_MENTOR' && payload.role !== 'STUDENT') {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}