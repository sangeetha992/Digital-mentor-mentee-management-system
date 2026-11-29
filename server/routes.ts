import crypto from 'crypto';
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  authenticate,
  requireRole,
  enforceStudentReadOnly,
  isMentorAuthorizedForStudent,
  recordBackendAuditLog,
} from './rbac';
import type { AuthenticatedRequest } from './rbac';
import { getDb, saveDb } from './db';
import type { DbUser, DbMentor } from './db';
import { verifyPassword, hashPassword, generateToken, verifyToken } from './auth';

// -------------------------------------------------------------
// SERVER-SIDE INSTITUTIONAL PASSKEY VERIFICATION & RATE LIMITING
// -------------------------------------------------------------
const PASSKEY_DIGEST_SALT = 'rymec_vtu_inst_passkey_salt_2026_v1';

// Server-side-only salted HMAC-SHA256 digests used strictly as fallback when
// INSTITUTIONAL_FACULTY_PASSKEY is not explicitly configured in process.env.
const FALLBACK_PASSKEY_DIGESTS: readonly string[] = Object.freeze([
  '8a59e5db5819911bb373068d72c7ad198f81aadcf321a8a748be3f32e7d09fbf',
  '7d2499b111346c5d49bdd8ec3ef96854a29766629353bc710dc1ce7f8934ad35',
]);

function computePasskeyDigest(value: string): Buffer {
  return crypto.createHmac('sha256', PASSKEY_DIGEST_SALT).update(value).digest();
}

function timingSafeHexEquals(candidateDigest: Buffer, expectedHex: string): boolean {
  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  if (candidateDigest.length !== expectedBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidateDigest, expectedBuffer);
}

function verifyInstitutionalFacultyPasskey(submittedPasskey: unknown): boolean {
  if (typeof submittedPasskey !== 'string') {
    return false;
  }

  const normalized = submittedPasskey.trim();
  if (!normalized || normalized.length > 256) {
    return false;
  }

  const candidateDigest = computePasskeyDigest(normalized);

  const configuredKeys: string[] = [];
  const primaryEnvKey = process.env.INSTITUTIONAL_FACULTY_PASSKEY?.trim();
  if (primaryEnvKey && primaryEnvKey !== 'SET_CONFIDENTIAL_FACULTY_PASSKEY_HERE') {
    configuredKeys.push(primaryEnvKey);
  }

  const multiEnvKeys = process.env.INSTITUTIONAL_FACULTY_PASSKEYS;
  if (multiEnvKeys) {
    for (const part of multiEnvKeys.split(',')) {
      const cleaned = part.trim();
      if (cleaned && cleaned !== 'SET_CONFIDENTIAL_FACULTY_PASSKEY_HERE') {
        configuredKeys.push(cleaned);
      }
    }
  }

  if (configuredKeys.length > 0) {
    let matched = false;
    for (const expectedKey of configuredKeys) {
      const expectedDigest = computePasskeyDigest(expectedKey);
      if (
        candidateDigest.length === expectedDigest.length &&
        crypto.timingSafeEqual(candidateDigest, expectedDigest)
      ) {
        matched = true;
      }
    }
    return matched;
  }

  let matched = false;
  for (const digestHex of FALLBACK_PASSKEY_DIGESTS) {
    if (timingSafeHexEquals(candidateDigest, digestHex)) {
      matched = true;
    }
  }
  return matched;
}

interface RateLimitRecord {
  attempts: number;
  windowStart: number;
  lockedUntil: number;
}

const PASSKEY_MAX_FAILED_ATTEMPTS = 5;
const PASSKEY_WINDOW_MS = 15 * 60 * 1000;
const PASSKEY_LOCKOUT_MS = 15 * 60 * 1000;

const LOGIN_MAX_FAILED_ATTEMPTS = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

const passkeyAttemptStore = new Map<string, RateLimitRecord>();
const loginAttemptStore = new Map<string, RateLimitRecord>();

setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of passkeyAttemptStore.entries()) {
    if (now > rec.lockedUntil && now - rec.windowStart > PASSKEY_WINDOW_MS) {
      passkeyAttemptStore.delete(key);
    }
  }
  for (const [key, rec] of loginAttemptStore.entries()) {
    if (now > rec.lockedUntil && now - rec.windowStart > LOGIN_WINDOW_MS) {
      loginAttemptStore.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkStoreLimit(
  store: Map<string, RateLimitRecord>,
  key: string,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number; remainingAttempts: number } {
  const maxAttempts = store === passkeyAttemptStore ? PASSKEY_MAX_FAILED_ATTEMPTS : LOGIN_MAX_FAILED_ATTEMPTS;
  const now = Date.now();
  const record = store.get(key);

  if (!record) {
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: maxAttempts };
  }

  if (record.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
      remainingAttempts: 0,
    };
  }

  if (now - record.windowStart > windowMs) {
    store.delete(key);
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: maxAttempts };
  }

  return {
    allowed: record.attempts < maxAttempts,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, maxAttempts - record.attempts),
  };
}

function recordStoreFailure(
  store: Map<string, RateLimitRecord>,
  key: string,
  maxAttempts: number,
  windowMs: number,
  lockoutMs: number
): { locked: boolean; retryAfterSeconds: number; remainingAttempts: number } {
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || now - existing.windowStart > windowMs) {
    store.set(key, { attempts: 1, windowStart: now, lockedUntil: 0 });
    return { locked: false, retryAfterSeconds: 0, remainingAttempts: Math.max(0, maxAttempts - 1) };
  }

  existing.attempts += 1;
  if (existing.attempts >= maxAttempts) {
    existing.lockedUntil = now + lockoutMs;
    store.set(key, existing);
    return { locked: true, retryAfterSeconds: Math.ceil(lockoutMs / 1000), remainingAttempts: 0 };
  }

  store.set(key, existing);
  return {
    locked: false,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, maxAttempts - existing.attempts),
  };
}

function checkFacultyPasskeyRateLimit(req: Request) {
  return checkStoreLimit(passkeyAttemptStore, `passkey:${getClientIp(req)}`, PASSKEY_WINDOW_MS);
}

function recordFailedPasskeyAttempt(req: Request) {
  return recordStoreFailure(
    passkeyAttemptStore,
    `passkey:${getClientIp(req)}`,
    PASSKEY_MAX_FAILED_ATTEMPTS,
    PASSKEY_WINDOW_MS,
    PASSKEY_LOCKOUT_MS
  );
}

function resetPasskeyAttempts(req: Request): void {
  passkeyAttemptStore.delete(`passkey:${getClientIp(req)}`);
}

function checkLoginRateLimit(req: Request, loginId: string) {
  const key = `login:${getClientIp(req)}:${String(loginId || '').trim().toLowerCase()}`;
  return checkStoreLimit(loginAttemptStore, key, LOGIN_WINDOW_MS);
}

function recordFailedLoginAttempt(req: Request, loginId: string) {
  const key = `login:${getClientIp(req)}:${String(loginId || '').trim().toLowerCase()}`;
  return recordStoreFailure(
    loginAttemptStore,
    key,
    LOGIN_MAX_FAILED_ATTEMPTS,
    LOGIN_WINDOW_MS,
    LOGIN_LOCKOUT_MS
  );
}

function resetLoginAttempts(req: Request, loginId: string): void {
  const key = `login:${getClientIp(req)}:${String(loginId || '').trim().toLowerCase()}`;
  loginAttemptStore.delete(key);
}

function noStoreAuthHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
}

export const apiRouter = Router();

// Apply no-cache security headers on all authentication routes
apiRouter.use('/auth', noStoreAuthHeaders);

// Apply student read-only protection to all API mutations
apiRouter.use(enforceStudentReadOnly);

// Health check
apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ONLINE',
    system: 'Digital Mentor-Mentee Management System',
    timestamp: new Date().toISOString(),
    version: '1.0.0-offline-pwa',
  });
});

// -------------------------------------------------------------
// 1. AUTHENTICATION & FACULTY-ONLY REGISTRATION (STRICT RBAC)
// -------------------------------------------------------------

apiRouter.post('/auth/login', (req, res) => {
  const { loginId, password, expectedRole } = req.body;
  if (!loginId || !password) {
    return res.status(400).json({ error: 'Login ID and password are required.' });
  }

  const cleanLoginId = String(loginId).trim();

  // Brute-force protection: rate limit repeated failed login attempts
  const rateStatus = checkLoginRateLimit(req, cleanLoginId);
  if (!rateStatus.allowed) {
    const retryMins = Math.max(1, Math.ceil(rateStatus.retryAfterSeconds / 60));
    res.setHeader('Retry-After', String(rateStatus.retryAfterSeconds));
    return res.status(429).json({
      code: 'RATE_LIMITED',
      error: `Too many failed sign-in attempts. For account security, login is temporarily locked. Please try again in ${retryMins} minute(s).`,
    });
  }

  const db = getDb();
  const user = db.users.find(
    (u) => u.loginId.toLowerCase() === cleanLoginId.toLowerCase()
  );

  if (!user) {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(401).json({
      code: 'ACCOUNT_NOT_FOUND',
      error: 'Invalid credentials or user account does not exist.',
    });
  }

  // Enforce strict role separation between Faculty Mentor, Student, and Admin portals
  if (expectedRole === 'FACULTY_MENTOR' && user.role !== 'FACULTY_MENTOR') {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(403).json({
      code: 'ROLE_MISMATCH',
      error: 'Access denied. Please sign in through the portal corresponding to your assigned role.',
    });
  }
  if (expectedRole === 'STUDENT' && user.role !== 'STUDENT') {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(403).json({
      code: 'ROLE_MISMATCH',
      error: 'Access denied. Please sign in through the portal corresponding to your assigned role.',
    });
  }
  if (expectedRole === 'ADMIN' && !['MAIN_ADMIN', 'DEPT_ADMIN'].includes(user.role)) {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(403).json({
      code: 'ROLE_MISMATCH',
      error: 'Access denied. Administrative privileges required.',
    });
  }

  if (!user.active) {
    return res.status(403).json({
      code: 'ACCOUNT_DEACTIVATED',
      error: 'This account has been deactivated. Please contact your institution administrator.',
    });
  }

  const isValid = verifyPassword(String(password), user.passwordHash);
  if (!isValid) {
    const failure = recordFailedLoginAttempt(req, cleanLoginId);
    if (failure.locked) {
      const retryMins = Math.max(1, Math.ceil(failure.retryAfterSeconds / 60));
      res.setHeader('Retry-After', String(failure.retryAfterSeconds));
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: `Too many failed sign-in attempts. Access temporarily locked for ${retryMins} minute(s).`,
      });
    }
    return res.status(401).json({
      code: 'INVALID_PASSWORD',
      error: 'Invalid login credentials. Please verify your Login ID / USN and password.',
    });
  }

  // Successful login resets rate limit window
  resetLoginAttempts(req, cleanLoginId);

  // Issue cryptographically signed token
  const token = generateToken({
    userId: user.id,
    loginId: user.loginId,
    role: user.role,
    departmentId: user.departmentId,
  });

  recordBackendAuditLog(
    { userId: user.id, loginId: user.loginId, role: user.role, departmentId: user.departmentId, exp: 0 },
    'LOGIN',
    'Auth',
    user.id,
    user.name,
    `Authenticated successfully via role ${user.role}`
  );

  // Return sanitized user without passwordHash plus role profile
  const { passwordHash, ...sanitizedUser } = user;
  const mentorProfile =
    user.role === 'FACULTY_MENTOR'
      ? db.mentors.find((m) => m.userId === user.id || m.loginId.toLowerCase() === user.loginId.toLowerCase())
      : undefined;
  const studentProfile =
    user.role === 'STUDENT'
      ? db.students.find((s) => s.userId === user.id || s.usn.toLowerCase() === user.loginId.toLowerCase())
      : undefined;

  res.json({
    success: true,
    token,
    user: sanitizedUser,
    mentor: mentorProfile,
    student: studentProfile,
    message: `Welcome back, ${user.name}!`,
  });
});

// Public endpoint to retrieve registered mentors (returns only public directory info, never secrets)
apiRouter.get('/public/mentors', (_req, res) => {
  const db = getDb();
  const activeMentors = db.mentors
    .filter((m) => m.active)
    .map((m) => {
      const dept = db.departments.find((d) => d.id === m.departmentId);
      return {
        id: m.id,
        name: m.name,
        designation: m.designation,
        departmentId: m.departmentId,
        departmentCode: dept?.code || 'GEN',
        departmentName: dept?.name || 'General',
        email: m.email,
      };
    });
  res.json({ mentors: activeMentors });
});

// Secure Faculty-Only Registration with Server-Side Institutional Passkey & Rate Limiting
apiRouter.post('/auth/register-mentor', (req, res) => {
  // Block any authenticated student session from accessing faculty registration
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const existingSession = verifyToken(authHeader.split(' ')[1]);
    if (existingSession && existingSession.role === 'STUDENT') {
      return res.status(403).json({
        code: 'ROLE_FORBIDDEN',
        error: 'Access denied. Student accounts are not permitted to access faculty registration.',
      });
    }
  }

  // Enforce strict brute-force rate limiting BEFORE validating passkey
  const rateLimit = checkFacultyPasskeyRateLimit(req);
  if (!rateLimit.allowed) {
    const retryMins = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
    res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
    recordBackendAuditLog(
      { userId: 'anonymous', loginId: 'unauthenticated', role: 'FACULTY_MENTOR', exp: 0 },
      'RATE_LIMIT_BLOCKED',
      'Auth',
      'register-mentor',
      'Faculty Registration',
      'Blocked faculty registration attempt due to repeated invalid passkey submissions'
    );
    return res.status(429).json({
      code: 'RATE_LIMITED',
      error: `Too many invalid passkey attempts. Registration is temporarily locked for security. Please try again in ${retryMins} minute(s).`,
    });
  }

  const { loginId, password, name, email, phone, departmentId, designation, passkey } = req.body;

  // Server-side constant-time verification of the confidential Institutional Faculty Passkey
  if (!verifyInstitutionalFacultyPasskey(passkey)) {
    const failure = recordFailedPasskeyAttempt(req);
    recordBackendAuditLog(
      { userId: 'anonymous', loginId: String(loginId || 'unknown').slice(0, 40), role: 'FACULTY_MENTOR', exp: 0 },
      'FAILED_PASSKEY_ATTEMPT',
      'Auth',
      'register-mentor',
      'Faculty Registration',
      'Rejected faculty mentor registration due to invalid institutional passkey'
    );

    if (failure.locked) {
      const retryMins = Math.max(1, Math.ceil(failure.retryAfterSeconds / 60));
      res.setHeader('Retry-After', String(failure.retryAfterSeconds));
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: `Too many invalid passkey attempts. Registration is temporarily locked for ${retryMins} minute(s). Please contact your institution administrator.`,
      });
    }

    return res.status(403).json({
      code: 'INVALID_PASSKEY',
      error: 'Invalid Institutional Faculty Passkey. Only authorized faculty members can register. Please contact your institution administrator.',
    });
  }

  if (!loginId || !password || !name) {
    return res.status(400).json({ error: 'Username/Login ID, Password, and Full Name are required.' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const db = getDb();
  const cleanLoginId = String(loginId).trim();
  if (db.users.some((u) => u.loginId.toLowerCase() === cleanLoginId.toLowerCase())) {
    return res.status(409).json({ error: `An account with username '${cleanLoginId}' already exists. Please choose a different username or log in.` });
  }

  // Valid passkey & fields — reset rate limit for this IP
  resetPasskeyAttempts(req);

  const userId = `user-mentor-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const mentorId = `mentor-${Date.now()}`;
  const passwordHash = hashPassword(password);
  const today = new Date().toISOString().split('T')[0];

  const newUser: DbUser = {
    id: userId,
    loginId: cleanLoginId,
    passwordHash,
    name: String(name).trim(),
    email: email?.trim() || `${cleanLoginId.toLowerCase()}@college.edu.in`,
    phone: phone?.trim() || '',
    role: 'FACULTY_MENTOR',
    departmentId: departmentId || 'dept-ise',
    active: true,
    createdAt: today,
  };

  const newMentor: DbMentor = {
    id: mentorId,
    userId,
    name: String(name).trim(),
    loginId: cleanLoginId,
    email: newUser.email,
    phone: newUser.phone || '',
    departmentId: newUser.departmentId || 'dept-ise',
    designation: designation?.trim() || 'Assistant Professor',
    maxMentees: 10,
    active: true,
    allowAddStudents: true,
    assignedClasses: [],
  };

  db.users.push(newUser);
  db.mentors.push(newMentor);
  saveDb(db);

  recordBackendAuditLog(
    { userId, loginId: cleanLoginId, role: 'FACULTY_MENTOR', departmentId: newUser.departmentId, exp: 0 },
    'REGISTER',
    'Mentors',
    mentorId,
    newMentor.name,
    `Authorized faculty mentor account registered via verified institutional passkey: ${newMentor.name} (${cleanLoginId})`
  );

  const token = generateToken({
    userId: newUser.id,
    loginId: newUser.loginId,
    role: newUser.role,
    departmentId: newUser.departmentId,
  });

  const { passwordHash: _, ...sanitizedUser } = newUser;
  res.status(201).json({
    success: true,
    token,
    user: sanitizedUser,
    mentor: newMentor,
    message: `Faculty Mentor account for "${newMentor.name}" registered successfully! You can now sign in.`,
  });
});

// Authenticated Self-service Faculty Mentor Deregistration & Data Deletion (Strict RBAC)
apiRouter.post('/auth/deregister-mentor', authenticate, requireRole(['FACULTY_MENTOR', 'MAIN_ADMIN']), (req: AuthenticatedRequest, res: Response) => {
  const { mentorId, userId } = req.body;
  const requester = req.user!;

  const db = getDb();
  const mentorIndex = db.mentors.findIndex(
    (m) =>
      (mentorId && m.id === mentorId) ||
      (userId && m.userId === userId) ||
      m.userId === requester.userId
  );
  const mentor = mentorIndex !== -1 ? db.mentors[mentorIndex] : null;

  if (!mentor) {
    return res.status(404).json({ error: 'Faculty mentor record not found.' });
  }

  // Faculty mentors can ONLY deregister their own account
  if (requester.role === 'FACULTY_MENTOR' && mentor.userId !== requester.userId) {
    return res.status(403).json({ error: 'Forbidden: You are only authorized to deregister your own faculty account.' });
  }

  // Unassign all mentees
  db.students.forEach((s) => {
    if (
      s.mentorId === mentor.id ||
      s.mentorId === mentor.userId ||
      (mentor.loginId && s.mentorId?.toLowerCase() === mentor.loginId.toLowerCase())
    ) {
      s.mentorId = '';
    }
  });

  // Remove mentoring sessions & action plans created by mentor
  db.mentoringSessions = db.mentoringSessions.filter((ms) => ms.mentorId !== mentor.id);
  db.actionPlans = db.actionPlans.filter((ap) => ap.mentorId !== mentor.id);

  // Remove mentor and user
  db.mentors.splice(mentorIndex, 1);
  db.users = db.users.filter((u) => u.id !== mentor.userId && u.id !== userId);

  saveDb(db);

  recordBackendAuditLog(
    requester,
    'DELETE',
    'Mentors',
    mentor.id,
    mentor.name,
    `Faculty mentor deregistered account and removed associated records`
  );

  res.json({
    success: true,
    message: 'Faculty mentor account and data have been successfully deleted and deregistered.',
  });
});

// Student Self-Registration is STRICTLY DISABLED (Requirement 6: Mentor-Provisioned Only)
apiRouter.post('/auth/register-student', (_req, res) => {
  return res.status(403).json({
    code: 'SELF_REGISTRATION_DISABLED',
    error: 'Student self-registration is disabled. Student accounts must be created and authorized exclusively by a registered Faculty Mentor.',
  });
});

// Self-service Mentor Selection for Logged-In Student
apiRouter.post('/student/select-mentor', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const { mentorId } = req.body;
  const db = getDb();

  // Find student record for authenticated user
  const student = db.students.find(
    (s) => s.userId === req.user?.userId || s.usn.toLowerCase() === req.user?.loginId.toLowerCase()
  );

  if (!student) {
    return res.status(404).json({ error: 'Student record not found for your account.' });
  }

  if (!mentorId) {
    // Unassign mentor
    student.mentorId = '';
    saveDb(db);
    recordBackendAuditLog(
      req.user!,
      'UPDATE',
      'Students',
      student.id,
      `${student.usn} - ${student.name}`,
      `Student unassigned faculty mentor`
    );
    return res.json({ success: true, message: 'Mentor unassigned successfully.' });
  }

  const mentor = db.mentors.find((m) => m.id === mentorId && m.active);
  if (!mentor) {
    return res.status(404).json({ error: 'Selected faculty mentor not found or inactive.' });
  }

  student.mentorId = mentor.id;
  saveDb(db);

  recordBackendAuditLog(
    req.user!,
    'UPDATE',
    'Students',
    student.id,
    `${student.usn} - ${student.name}`,
    `Student selected faculty mentor: ${mentor.name} (${mentor.designation})`
  );

  res.json({
    success: true,
    message: `Faculty mentor successfully assigned: ${mentor.name}!`,
    mentor: {
      id: mentor.id,
      name: mentor.name,
      designation: mentor.designation,
      email: mentor.email,
    },
  });
});

apiRouter.get('/auth/me', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.user?.userId);
  if (!user) {
    return res.status(404).json({ error: 'User record not found.' });
  }
  const { passwordHash, ...sanitizedUser } = user;
  res.json({ user: sanitizedUser });
});

// -------------------------------------------------------------
// 2. ACCOUNT MANAGEMENT & PASSWORD RESET (Requirement 1.A & 2)
// -------------------------------------------------------------

apiRouter.post('/admin/create-account', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN']), (req: AuthenticatedRequest, res: Response) => {
  const { loginId, password, name, email, phone, role, departmentId, designation } = req.body;

  if (!loginId || !password || !name || !role) {
    return res.status(400).json({ error: 'Missing mandatory fields: loginId, password, name, and role are required.' });
  }

  const db = getDb();
  const exists = db.users.some((u) => u.loginId.toLowerCase() === loginId.trim().toLowerCase());
  if (exists) {
    return res.status(409).json({ error: `An account with Login ID '${loginId}' already exists.` });
  }

  const newUserId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const passwordHash = hashPassword(password);

  const newUser: DbUser = {
    id: newUserId,
    loginId: loginId.trim(),
    passwordHash,
    name: name.trim(),
    email: email?.trim() || `${loginId.toLowerCase()}@college.edu.in`,
    phone: phone?.trim(),
    role,
    departmentId: departmentId || req.user?.departmentId || 'dept-ise',
    active: true,
    createdAt: new Date().toISOString().split('T')[0],
  };

  db.users.push(newUser);

  if (role === 'FACULTY_MENTOR') {
    const newMentor: DbMentor = {
      id: `mentor-${Date.now()}`,
      userId: newUserId,
      name: name.trim(),
      loginId: loginId.trim(),
      email: newUser.email,
      phone: newUser.phone || '',
      departmentId: newUser.departmentId || 'dept-ise',
      designation: designation || 'Assistant Professor',
      maxMentees: 20,
      active: true,
      allowAddStudents: true,
      assignedClasses: [],
    };
    db.mentors.push(newMentor);
  }

  saveDb(db);

  recordBackendAuditLog(
    req.user!,
    'CREATE_ACCOUNT',
    'Auth',
    newUserId,
    newUser.name,
    `Admin created new account for ${newUser.name} with role ${role}`
  );

  const { passwordHash: _, ...sanitized } = newUser;
  res.status(201).json({ success: true, user: sanitized, message: 'Account created successfully with secure password hash.' });
});

apiRouter.post('/admin/reset-password', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN']), (req: AuthenticatedRequest, res: Response) => {
  const { targetUserId, newPassword } = req.body;
  if (!targetUserId || !newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: 'Target user ID and valid new password (min 4 chars) are required.' });
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === targetUserId);
  if (!user) {
    return res.status(404).json({ error: 'Target user account not found.' });
  }

  user.passwordHash = hashPassword(newPassword);
  saveDb(db);

  recordBackendAuditLog(
    req.user!,
    'RESET_PASSWORD',
    'Auth',
    user.id,
    user.name,
    `Admin securely reset password for user ${user.loginId}`
  );

  res.json({ success: true, message: `Password for ${user.name} (${user.loginId}) was successfully updated.` });
});

apiRouter.put('/admin/toggle-user-status/:userId', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN']), (req: AuthenticatedRequest, res: Response) => {
  const { userId } = req.params;
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }

  user.active = !user.active;
  // Also sync mentor active status
  const mentor = db.mentors.find((m) => m.userId === userId);
  if (mentor) mentor.active = user.active;
  // Also sync student active status
  const student = db.students.find((s) => s.userId === userId);
  if (student) student.active = user.active;

  saveDb(db);

  recordBackendAuditLog(
    req.user!,
    'TOGGLE_STATUS',
    'Auth',
    user.id,
    user.name,
    `Account status toggled to ${user.active ? 'Active' : 'Disabled'}`
  );

  res.json({ success: true, active: user.active, message: `Account status updated to ${user.active ? 'Active' : 'Disabled'}.` });
});

// -------------------------------------------------------------
// 3. STUDENT MANAGEMENT (Requirement 1.B, 1.C, 2, 3)
// -------------------------------------------------------------

apiRouter.get('/students', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const user = req.user!;

  if (user.role === 'STUDENT') {
    // Requirement 1.C: Students must be able to view only their own information!
    const selfStudent = db.students.find((s) => s.userId === user.userId || s.usn === user.loginId);
    return res.json({ students: selfStudent ? [selfStudent] : [] });
  }

  if (user.role === 'FACULTY_MENTOR') {
    // Requirement 1.B: After login, mentor can access only the students assigned to them!
    const mentor = db.mentors.find((m) => m.userId === user.userId);
    if (!mentor) return res.json({ students: [] });

    const assignedStudents = db.students.filter((s) => {
      if (s.mentorId === mentor.id) return true;
      // Also allow students in classes assigned to this faculty
      return mentor.assignedClasses.some(
        (c) => c.batchId === s.batchId && c.sectionId === s.sectionId && c.semester === s.semester
      );
    });

    return res.json({ students: assignedStudents });
  }

  // Main Admin & Dept Admin get all (or department) students
  if (user.role === 'DEPT_ADMIN' && user.departmentId) {
    return res.json({ students: db.students.filter((s) => s.departmentId === user.departmentId) });
  }

  return res.json({ students: db.students });
});

apiRouter.post('/students', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const db = getDb();

  // Requirement 1.B & 1.C:
  // Students are BLOCKED.
  if (user.role === 'STUDENT') {
    return res.status(403).json({ error: 'Forbidden: Student accounts have strictly read-only access.' });
  }

  // Mentor can add new students if authorized (strict 10-student quota)
  let assignedMentorId = req.body.mentorId;
  if (user.role === 'FACULTY_MENTOR') {
    const mentor = db.mentors.find((m) => m.userId === user.userId);
    if (!mentor || mentor.allowAddStudents === false) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to add new students.' });
    }
    const currentCount = db.students.filter((s) => s.mentorId === mentor.id).length;
    if (currentCount >= 10) {
      return res.status(400).json({ error: `Mentor capacity reached: Maximum 10 students allowed under one mentor (${currentCount}/10).` });
    }
    assignedMentorId = mentor.id; // Automatically assign to this mentor
  }

  const { usn, name, email, phone, departmentId, branchId, batchId, sectionId, semester, parentName, parentPhone } = req.body;
  if (!usn || !name) {
    return res.status(400).json({ error: 'USN and Name are mandatory.' });
  }

  const cleanUsn = String(usn).trim().toUpperCase();
  if (db.students.some((s) => s.usn.toUpperCase() === cleanUsn) || db.users.some((u) => u.loginId.toUpperCase() === cleanUsn)) {
    return res.status(409).json({ error: `Student with USN '${cleanUsn}' already exists.` });
  }

  const newUserId = `user-stud-${Date.now()}`;
  const newStudId = `stud-${Date.now()}`;
  const rawPassword = String(req.body.password || req.body.initialPassword || `${cleanUsn.toLowerCase()}@123`).trim();

  // Create login user account for student with scrypt-hashed password
  const newStudentUser: DbUser = {
    id: newUserId,
    loginId: cleanUsn,
    passwordHash: hashPassword(rawPassword),
    name: String(name).trim(),
    email: email?.trim() || `${cleanUsn.toLowerCase()}@college.edu.in`,
    phone: phone?.trim(),
    role: 'STUDENT',
    departmentId: departmentId || user.departmentId || 'dept-ise',
    branchId: branchId || 'br-ise',
    active: true,
    createdAt: new Date().toISOString().split('T')[0],
  };

  const newStudent = {
    id: newStudId,
    userId: newUserId,
    usn: cleanUsn,
    name: String(name).trim(),
    email: newStudentUser.email,
    phone: newStudentUser.phone || '',
    departmentId: newStudentUser.departmentId,
    branchId: branchId || 'br-ise',
    batchId: batchId || 'batch-2327',
    sectionId: sectionId || 'sec-ise-a',
    semester: Number(semester) || 4,
    mentorId: assignedMentorId || undefined,
    active: true,
    parentName: parentName?.trim(),
    parentPhone: parentPhone?.trim(),
    admissionDate: new Date().toISOString().split('T')[0],
  };

  db.users.push(newStudentUser);
  db.students.push(newStudent);
  saveDb(db);

  recordBackendAuditLog(
    user,
    'CREATE_STUDENT',
    'Students',
    newStudId,
    `${cleanUsn} - ${name}`,
    `Added new student record and generated hashed student login credentials`
  );

  res.status(201).json({ success: true, student: newStudent, message: 'Student created successfully with login credentials.' });
});

// Faculty Mentor Bulk Student Credentials Provisioning (Strict RBAC + 10-student quota)
apiRouter.post('/mentor/students/bulk-import', authenticate, requireRole(['FACULTY_MENTOR', 'DEPT_ADMIN', 'MAIN_ADMIN']), (req: AuthenticatedRequest, res: Response) => {
  const requester = req.user!;
  const { records } = req.body;
  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'Student records array is required.' });
  }

  const db = getDb();
  const mentor = db.mentors.find((m) => m.userId === requester.userId || m.id === req.body.mentorId);
  if (!mentor) {
    return res.status(404).json({ error: 'Authorized faculty mentor record not found.' });
  }
  if (requester.role === 'FACULTY_MENTOR' && mentor.userId !== requester.userId) {
    return res.status(403).json({ error: 'Forbidden: You can only provision students under your own mentor account.' });
  }

  const currentCount = db.students.filter((s) => s.mentorId === mentor.id).length;
  let remainingSlots = 10 - currentCount;
  if (remainingSlots <= 0) {
    return res.status(400).json({
      error: `Mentor capacity reached: Maximum 10 students allowed under one mentor (${currentCount}/10).`,
    });
  }

  let imported = 0;
  const errors: string[] = [];
  const createdStudents: any[] = [];
  const today = new Date().toISOString().split('T')[0];

  records.forEach((row: any, i: number) => {
    if (remainingSlots <= 0) {
      errors.push(`Row ${i + 1}: Quota limit reached (max 10 students per mentor).`);
      return;
    }
    const cleanUsn = String(row.usn || '').trim().toUpperCase();
    const cleanName = String(row.name || '').trim();
    const rawPassword = String(row.password || '').trim() || `${cleanUsn.toLowerCase()}@123`;

    if (!cleanUsn || !cleanName) {
      errors.push(`Row ${i + 1}: Student Name and USN are required.`);
      return;
    }

    if (db.users.some((u) => u.loginId.toUpperCase() === cleanUsn)) {
      errors.push(`Row ${i + 1}: Student with USN '${cleanUsn}' already exists.`);
      return;
    }

    const userId = `user-stud-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`;
    const studentId = `stud-${Date.now()}-${i}`;

    const newUser: DbUser = {
      id: userId,
      loginId: cleanUsn,
      passwordHash: hashPassword(rawPassword),
      name: cleanName,
      email: row.email?.trim() || `${cleanUsn.toLowerCase()}@college.edu.in`,
      phone: row.phone?.trim() || '+91 80000 00000',
      role: 'STUDENT',
      departmentId: mentor.departmentId,
      branchId: row.branch || mentor.departmentId,
      active: true,
      createdAt: today,
    };

    const newStud = {
      id: studentId,
      userId,
      usn: cleanUsn,
      name: cleanName,
      email: newUser.email,
      phone: newUser.phone || '',
      departmentId: mentor.departmentId,
      branchId: row.branch || mentor.departmentId,
      batchId: 'batch-2023',
      sectionId: row.section ? `sec-${String(row.section).toLowerCase()}` : 'sec-a',
      semester: Number(row.semester) || 4,
      mentorId: mentor.id,
      active: true,
      admissionDate: today,
    };

    db.users.push(newUser);
    db.students.push(newStud);
    createdStudents.push(newStud);
    remainingSlots--;
    imported++;
  });

  if (imported > 0) {
    saveDb(db);
    recordBackendAuditLog(
      requester,
      'IMPORT_CREDENTIALS',
      'Students',
      mentor.id,
      mentor.name,
      `Faculty mentor provisioned ${imported} assigned student accounts via bulk import`
    );
  }

  res.status(201).json({ success: true, imported, errors, students: createdStudents });
});

apiRouter.put('/students/:id', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { id } = req.params;
  const db = getDb();

  // Requirement 1.C: Block students
  if (user.role === 'STUDENT') {
    return res.status(403).json({ error: 'Forbidden: Student accounts have strictly read-only access.' });
  }

  // Requirement 1.B: Mentors cannot modify students not assigned to them!
  if (user.role === 'FACULTY_MENTOR') {
    if (!isMentorAuthorizedForStudent(user.userId, id)) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to modify students not assigned to you.' });
    }
  }

  const studentIdx = db.students.findIndex((s) => s.id === id);
  if (studentIdx === -1) {
    return res.status(404).json({ error: 'Student record not found.' });
  }

  // Apply updates (excluding USN if unique violation)
  const existing = db.students[studentIdx];
  const updates = { ...req.body };
  delete updates.id;
  delete updates.userId;

  db.students[studentIdx] = { ...existing, ...updates };

  // Sync user table name / email
  const userIdx = db.users.findIndex((u) => u.id === existing.userId);
  if (userIdx !== -1) {
    if (updates.name) db.users[userIdx].name = updates.name;
    if (updates.email) db.users[userIdx].email = updates.email;
    if (updates.phone) db.users[userIdx].phone = updates.phone;
  }

  saveDb(db);

  recordBackendAuditLog(
    user,
    'UPDATE_STUDENT',
    'Students',
    id,
    existing.name,
    `Updated student profile information`
  );

  res.json({ success: true, student: db.students[studentIdx], message: 'Student profile updated successfully.' });
});

// -------------------------------------------------------------
// 4. ATTENDANCE & OFFLINE DE-DUPLICATED SYNC (Requirement 4 & 6)
// -------------------------------------------------------------

apiRouter.get('/attendance', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const user = req.user!;

  if (user.role === 'STUDENT') {
    // Only student's own attendance
    const student = db.students.find((s) => s.userId === user.userId || s.usn === user.loginId);
    return res.json({ attendance: student ? db.attendance.filter((a) => a.studentId === student.id) : [] });
  }

  if (user.role === 'FACULTY_MENTOR') {
    const mentor = db.mentors.find((m) => m.userId === user.userId);
    if (!mentor) return res.json({ attendance: [] });

    const menteeIds = db.students.filter((s) => s.mentorId === mentor.id).map((s) => s.id);
    const assignedSubIds = mentor.assignedClasses.map((c) => c.subjectId);

    const relevant = db.attendance.filter(
      (a) => menteeIds.includes(a.studentId) || assignedSubIds.includes(a.subjectId) || a.markedByMentorId === mentor.id
    );
    return res.json({ attendance: relevant });
  }

  return res.json({ attendance: db.attendance });
});

apiRouter.post('/attendance', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN', 'FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const { subjectId, date, entries, batchId, sectionId, semester } = req.body;
  if (!subjectId || !date || !Array.isArray(entries)) {
    return res.status(400).json({ error: 'Subject ID, date, and entries array are required.' });
  }

  const db = getDb();
  const mentor = db.mentors.find((m) => m.userId === req.user?.userId);
  const mentorId = mentor ? mentor.id : 'admin-override';

  // De-duplicate & update for the same subject & date
  const studentIdsInBatch = entries.map((e: any) => e.studentId);
  db.attendance = db.attendance.filter(
    (a) => !(a.subjectId === subjectId && a.date === date && studentIdsInBatch.includes(a.studentId))
  );

  const newEntries = entries.map((e: any, idx: number) => ({
    id: `att-${Date.now()}-${idx}`,
    studentId: e.studentId,
    subjectId,
    date,
    status: e.status,
    markedByMentorId: mentorId,
    batchId: batchId || 'batch-2327',
    sectionId: sectionId || 'sec-ise-a',
    semester: semester || 4,
  }));

  db.attendance.push(...newEntries);
  saveDb(db);

  recordBackendAuditLog(
    req.user!,
    'MARK_ATTENDANCE',
    'Attendance',
    subjectId,
    `Attendance on ${date}`,
    `Recorded attendance for ${newEntries.length} students`
  );

  res.json({ success: true, count: newEntries.length, message: `Recorded attendance for ${newEntries.length} students.` });
});

/**
 * Requirement 6: Offline Attendance Synchronizer with De-duplication
 */
apiRouter.post('/attendance/sync', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN', 'FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const { batches } = req.body;
  if (!Array.isArray(batches) || batches.length === 0) {
    return res.json({ success: true, syncedBatches: 0, insertedEntries: 0, message: 'No batches to synchronize.' });
  }

  const db = getDb();
  let inserted = 0;
  let updated = 0;
  let duplicatesSkipped = 0;

  batches.forEach((batchItem: any) => {
    const payload = batchItem.payload || batchItem;
    const entries = payload.entries || [];
    const subjectId = payload.subjectId;
    const date = payload.date;

    if (!subjectId || !date || !Array.isArray(entries)) return;

    entries.forEach((ent: any) => {
      const existingIdx = db.attendance.findIndex(
        (a) => a.studentId === ent.studentId && a.subjectId === subjectId && a.date === date
      );

      if (existingIdx >= 0) {
        if (db.attendance[existingIdx].status === ent.status) {
          duplicatesSkipped++;
        } else {
          // Update status if changed offline
          db.attendance[existingIdx].status = ent.status;
          updated++;
        }
      } else {
        db.attendance.push({
          id: `att-sync-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          studentId: ent.studentId,
          subjectId,
          date,
          status: ent.status,
          markedByMentorId: payload.mentorId || 'offline-sync',
          batchId: payload.batchId || 'batch-2327',
          sectionId: payload.sectionId || 'sec-ise-a',
          semester: payload.semester || 4,
        });
        inserted++;
      }
    });
  });

  saveDb(db);

  recordBackendAuditLog(
    req.user!,
    'SYNC_OFFLINE_ATTENDANCE',
    'Attendance',
    `sync-${Date.now()}`,
    'Offline Sync Engine',
    `Synchronized ${batches.length} batches: ${inserted} inserted, ${updated} updated, ${duplicatesSkipped} duplicates skipped.`
  );

  res.json({
    success: true,
    syncedBatches: batches.length,
    insertedEntries: inserted,
    updatedEntries: updated,
    duplicatesSkipped,
    message: `Synchronized ${inserted + updated} attendance records (${duplicatesSkipped} duplicates prevented).`,
  });
});

// -------------------------------------------------------------
// 5. IA MARKS (Requirement 1.B, 1.C, 2)
// -------------------------------------------------------------

apiRouter.post('/marks/ia', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN', 'FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { studentId, subjectId, semester, ia1, ia2, ia3, assignment, maxMarksPerIA } = req.body;

  if (!studentId || !subjectId) {
    return res.status(400).json({ error: 'studentId and subjectId are required.' });
  }

  // Mentor authority check
  if (user.role === 'FACULTY_MENTOR') {
    if (!isMentorAuthorizedForStudent(user.userId, studentId)) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to record marks for this student.' });
    }
  }

  const db = getDb();
  const ias = [Number(ia1) || 0, Number(ia2) || 0, Number(ia3) || 0].sort((a, b) => b - a);
  const bestTwoAvg = (ias[0] + ias[1]) / 2;
  const bestOfAverage = Number((bestTwoAvg + (Number(assignment) || 0)).toFixed(1));

  const existingIdx = db.iaMarks.findIndex(
    (m) => m.studentId === studentId && m.subjectId === subjectId && m.semester === semester
  );

  const record = {
    id: existingIdx >= 0 ? db.iaMarks[existingIdx].id : `ia-${Date.now()}`,
    studentId,
    subjectId,
    semester: Number(semester) || 4,
    ia1: Number(ia1) || 0,
    ia2: Number(ia2) || 0,
    ia3: Number(ia3) || 0,
    assignment: Number(assignment) || 0,
    maxMarksPerIA: Number(maxMarksPerIA) || 30,
    bestOfAverage,
    updatedAt: new Date().toISOString().split('T')[0],
    markedByMentorId: user.userId,
  };

  if (existingIdx >= 0) {
    db.iaMarks[existingIdx] = record;
  } else {
    db.iaMarks.push(record);
  }

  saveDb(db);

  recordBackendAuditLog(
    user,
    'UPDATE_IA_MARKS',
    'IA Marks',
    record.id,
    `IA Marks: ${subjectId}`,
    `Updated IA marks (Best of Average: ${bestOfAverage})`
  );

  res.json({ success: true, record, message: 'Internal assessment marks recorded successfully.' });
});

// -------------------------------------------------------------
// 6. MENTORING SESSIONS & ACTION PLANS
// -------------------------------------------------------------

apiRouter.post('/mentoring/session', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN', 'FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { studentId, date, discussion, problemsConcerns, observation, advice, followUpDate } = req.body;

  if (user.role === 'FACULTY_MENTOR') {
    if (!isMentorAuthorizedForStudent(user.userId, studentId)) {
      return res.status(403).json({ error: 'Forbidden: You can only conduct mentoring sessions for your assigned mentees.' });
    }
  }

  const db = getDb();
  const mentor = db.mentors.find((m) => m.userId === user.userId);
  const newSession = {
    id: `sess-${Date.now()}`,
    studentId,
    mentorId: mentor?.id || 'admin',
    date: date || new Date().toISOString().split('T')[0],
    discussion: discussion?.trim() || '',
    problemsConcerns: problemsConcerns?.trim() || '',
    observation: observation?.trim() || '',
    advice: advice?.trim() || '',
    followUpDate: followUpDate || '',
    createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
  };

  db.mentoringSessions.unshift(newSession);
  saveDb(db);

  recordBackendAuditLog(user, 'CREATE_SESSION', 'Mentoring', newSession.id, 'Session', `Logged mentoring session with student`);

  res.status(201).json({ success: true, session: newSession, message: 'Mentoring session saved.' });
});

apiRouter.post('/mentoring/action-plan', authenticate, requireRole(['MAIN_ADMIN', 'DEPT_ADMIN', 'FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { studentId, problem, action, targetDate } = req.body;

  if (user.role === 'FACULTY_MENTOR') {
    if (!isMentorAuthorizedForStudent(user.userId, studentId)) {
      return res.status(403).json({ error: 'Forbidden: You can only create action plans for your assigned mentees.' });
    }
  }

  const db = getDb();
  const mentor = db.mentors.find((m) => m.userId === user.userId);
  const newPlan = {
    id: `actplan-${Date.now()}`,
    studentId,
    mentorId: mentor?.id || 'admin',
    problem: problem?.trim() || '',
    action: action?.trim() || '',
    targetDate: targetDate || '',
    status: 'In Progress',
    progressNotes: 'Action plan created by faculty mentor.',
    createdAt: new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
  };

  db.actionPlans.unshift(newPlan);
  saveDb(db);

  recordBackendAuditLog(user, 'CREATE_ACTION_PLAN', 'Action Plans', newPlan.id, 'Action Plan', `Created action plan for student`);

  res.status(201).json({ success: true, actionPlan: newPlan, message: 'Action plan created.' });
});

// -------------------------------------------------------------
// 7. SYSTEM DATABASE SYNC (Full authorized dataset for client state)
// -------------------------------------------------------------

apiRouter.get('/system/state', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const user = req.user!;

  // Sanitize users list (no passwordHash!)
  const sanitizedUsers = db.users.map(({ passwordHash, ...rest }) => rest);

  // If Student: sanitize students list so student only receives their own record
  let returnedStudents = db.students;
  let returnedAttendance = db.attendance;
  let returnedIaMarks = db.iaMarks;
  let returnedSessions = db.mentoringSessions;
  let returnedPlans = db.actionPlans;
  let returnedActivities = db.extraActivities;

  if (user.role === 'STUDENT') {
    const selfStudent = db.students.find((s) => s.userId === user.userId || s.usn === user.loginId);
    returnedStudents = selfStudent ? [selfStudent] : [];
    const selfId = selfStudent?.id;
    returnedAttendance = db.attendance.filter((a) => a.studentId === selfId);
    returnedIaMarks = db.iaMarks.filter((m) => m.studentId === selfId);
    returnedSessions = db.mentoringSessions.filter((s) => s.studentId === selfId);
    returnedPlans = db.actionPlans.filter((p) => p.studentId === selfId);
    returnedActivities = db.extraActivities.filter((a) => a.studentId === selfId);
  } else if (user.role === 'FACULTY_MENTOR') {
    // Mentor receives their assigned students
    const mentor = db.mentors.find((m) => m.userId === user.userId);
    if (mentor) {
      returnedStudents = db.students.filter((s) => {
        if (s.mentorId === mentor.id) return true;
        return mentor.assignedClasses.some(
          (c) => c.batchId === s.batchId && c.sectionId === s.sectionId && c.semester === s.semester
        );
      });
    }
  }

  res.json({
    departments: db.departments,
    branches: db.branches,
    academicYears: db.academicYears,
    batches: db.batches,
    sections: db.sections,
    subjects: db.subjects,
    users: sanitizedUsers,
    mentors: db.mentors,
    students: returnedStudents,
    attendance: returnedAttendance,
    iaMarks: returnedIaMarks,
    semesterMarks: db.semesterMarks,
    extraActivities: returnedActivities,
    mentoringSessions: returnedSessions,
    actionPlans: returnedPlans,
    auditLogs: user.role === 'STUDENT' ? [] : db.auditLogs,
    notifications: db.notifications,
  });
});
