import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  authenticate,
  requireRole,
  enforceStudentReadOnly,
  isMentorAuthorizedForStudent,
  recordBackendAuditLog,
} from './rbac.ts';
import type { AuthenticatedRequest } from './rbac.ts';
import {
  getDb,
  saveDb,
  resetDemoDb,
  resolveOrCreateInstitution,
  normalizeInstitutionSlug,
} from './db.ts';
import type { DbUser, DbMentor, CollegeDatabase } from './db.ts';
import {
  verifyPassword,
  hashPassword,
  isLegacyPasswordHash,
  generateToken,
  verifyToken,
  generateInitialStudentPassword,
} from './auth.ts';

// -------------------------------------------------------------
// VALIDATION & RATE LIMITING HELPERS
// -------------------------------------------------------------

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function validateEmailAddress(email: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, normalized, error: 'Please enter a valid email address.' };
  }
  return { valid: true, normalized };
}

function sanitizeUser(user: DbUser, extra?: Record<string, any>) {
  const { passwordHash: _ph, ...rest } = user;
  return extra ? { ...rest, ...extra } : rest;
}

interface RateLimitRecord {
  attempts: number;
  windowStart: number;
  lockedUntil: number;
}

const REGISTER_MAX_ATTEMPTS = 20;
const REGISTER_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_LOCKOUT_MS = 15 * 60 * 1000;

const LOGIN_MAX_FAILED_ATTEMPTS = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

const registerAttemptStore = new Map<string, RateLimitRecord>();
const loginAttemptStore = new Map<string, RateLimitRecord>();

setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of registerAttemptStore.entries()) {
    if (now > rec.lockedUntil && now - rec.windowStart > REGISTER_WINDOW_MS) {
      registerAttemptStore.delete(key);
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
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number; remainingAttempts: number } {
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

function recordStoreAttempt(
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

function checkLoginRateLimit(req: Request, identifier: string) {
  const key = `login:${getClientIp(req)}:${String(identifier || '').trim().toLowerCase()}`;
  return checkStoreLimit(loginAttemptStore, key, LOGIN_MAX_FAILED_ATTEMPTS, LOGIN_WINDOW_MS);
}

function recordFailedLoginAttempt(req: Request, identifier: string) {
  const key = `login:${getClientIp(req)}:${String(identifier || '').trim().toLowerCase()}`;
  return recordStoreAttempt(
    loginAttemptStore,
    key,
    LOGIN_MAX_FAILED_ATTEMPTS,
    LOGIN_WINDOW_MS,
    LOGIN_LOCKOUT_MS
  );
}

function resetLoginAttempts(req: Request, identifier: string): void {
  const key = `login:${getClientIp(req)}:${String(identifier || '').trim().toLowerCase()}`;
  loginAttemptStore.delete(key);
}

function noStoreAuthHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
}

function calculateVtuGrade(internalMarks: number, externalMarks: number): { totalMarks: number; grade: string; gradePoint: number } {
  const totalMarks = internalMarks + externalMarks;
  if (totalMarks >= 90) return { totalMarks, grade: 'O', gradePoint: 10 };
  if (totalMarks >= 80) return { totalMarks, grade: 'A+', gradePoint: 9 };
  if (totalMarks >= 70) return { totalMarks, grade: 'A', gradePoint: 8 };
  if (totalMarks >= 60) return { totalMarks, grade: 'B+', gradePoint: 7 };
  if (totalMarks >= 55) return { totalMarks, grade: 'B', gradePoint: 6 };
  if (totalMarks >= 50) return { totalMarks, grade: 'C', gradePoint: 5 };
  if (totalMarks >= 40) return { totalMarks, grade: 'P', gradePoint: 4 };
  return { totalMarks, grade: 'F', gradePoint: 0 };
}

const STANDARD_DEPT_CATALOG = [
  { id: 'dept-ise', code: 'ISE', name: 'Information Science & Engineering (ISE)' },
  { id: 'dept-cse', code: 'CSE', name: 'Computer Science & Engineering (CSE)' },
  { id: 'dept-ece', code: 'ECE', name: 'Electronics & Communication Engineering (ECE)' },
  { id: 'dept-aiml', code: 'AIML', name: 'Artificial Intelligence & Machine Learning (AIML)' },
  { id: 'dept-aids', code: 'AIDS', name: 'Artificial Intelligence & Data Science (AIDS)' },
  { id: 'dept-csds', code: 'CSDS', name: 'Computer Science & Data Science (CSDS)' },
  { id: 'dept-csai', code: 'CSAI', name: 'Computer Science & Artificial Intelligence (CSAI)' },
  { id: 'dept-civil', code: 'CIVIL', name: 'Civil Engineering (CIVIL)' },
  { id: 'dept-cybersecurity', code: 'CYBER', name: 'Cyber Security' },
  { id: 'dept-eee', code: 'EEE', name: 'Electrical & Electronics Engineering (EEE)' },
  { id: 'dept-ds', code: 'DS', name: 'Data Science (DS)' },
  { id: 'dept-me', code: 'ME', name: 'Mechanical Engineering (ME)' },
];

function resolveOrCreateDepartmentForInstitution(
  db: CollegeDatabase,
  institutionId: string,
  deptInput: string
): { departmentId: string; departmentName: string } {
  const raw = String(deptInput || '').trim();
  const cleanLower = raw.toLowerCase();

  // Match in DB (shared standard or same institution)
  const existingDbDept = db.departments.find(
    (d) =>
      (!d.institutionId || d.institutionId === institutionId) &&
      (d.id.toLowerCase() === cleanLower ||
        d.code.toLowerCase() === cleanLower ||
        d.name.toLowerCase() === cleanLower)
  );
  if (existingDbDept) {
    return { departmentId: existingDbDept.id, departmentName: existingDbDept.name };
  }

  // Match in standard catalog
  const catalogMatch = STANDARD_DEPT_CATALOG.find(
    (d) =>
      d.id.toLowerCase() === cleanLower ||
      d.code.toLowerCase() === cleanLower ||
      d.name.toLowerCase() === cleanLower
  );
  if (catalogMatch) {
    return { departmentId: catalogMatch.id, departmentName: catalogMatch.name };
  }

  const fallbackName = raw || 'General Department';
  const generatedCode = fallbackName
    .replace(/[^A-Za-z0-9 ]+/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 6) || 'DEPT';

  const newDept = {
    id: `dept-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    institutionId,
    code: generatedCode,
    name: fallbackName,
    active: true,
    createdAt: new Date().toISOString().split('T')[0],
  };
  db.departments.push(newDept);
  return { departmentId: newDept.id, departmentName: newDept.name };
}

export const apiRouter = Router();

apiRouter.use('/auth', noStoreAuthHeaders);

// Health check
apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ONLINE',
    system: 'Digital Mentor-Mentee Management System',
    timestamp: new Date().toISOString(),
    version: '3.2.0-faculty-registration',
  });
});

// Public non-sensitive auth configuration
apiRouter.get('/auth/config', (_req, res) => {
  res.json({
    registrationRequiresPasskey: false,
    roles: ['FACULTY_MENTOR', 'STUDENT'],
  });
});

// -------------------------------------------------------------
// 1. ISOLATED DEMO MODE ENDPOINTS (2 ROLES ONLY)
// -------------------------------------------------------------

apiRouter.post('/auth/demo-login', (req, res) => {
  const { role } = req.body;
  const demoDb = getDb(true);

  let targetUser: DbUser | undefined;
  if (role === 'FACULTY_MENTOR') {
    targetUser = demoDb.users.find((u) => u.role === 'FACULTY_MENTOR' && u.active);
  } else if (role === 'STUDENT') {
    targetUser = demoDb.users.find((u) => u.role === 'STUDENT' && u.active);
  } else {
    return res.status(400).json({ error: 'Only Faculty / Mentor and Student / Mentee roles are supported.' });
  }

  if (!targetUser) {
    return res.status(404).json({ error: 'Demo account unavailable.' });
  }

  const token = generateToken({
    userId: targetUser.id,
    loginId: targetUser.loginId,
    role: targetUser.role as 'FACULTY_MENTOR' | 'STUDENT',
    institutionId: targetUser.institutionId,
    institutionName: targetUser.institutionName,
    departmentId: targetUser.departmentId,
    isDemo: true,
  });

  const mentorProfile =
    targetUser.role === 'FACULTY_MENTOR'
      ? demoDb.mentors.find((m) => m.userId === targetUser!.id && m.institutionId === targetUser!.institutionId)
      : undefined;
  const studentProfile =
    targetUser.role === 'STUDENT'
      ? demoDb.students.find((s) => s.userId === targetUser!.id && s.institutionId === targetUser!.institutionId)
      : undefined;

  res.json({
    success: true,
    isDemo: true,
    token,
    user: sanitizeUser(targetUser, { isDemo: true }),
    mentor: mentorProfile,
    student: studentProfile,
    message: `Entered isolated DEMO Mode as ${targetUser.name}`,
  });
});

apiRouter.post('/demo/reset', authenticate, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user?.isDemo) {
    return res.status(403).json({ error: 'Demo reset is only allowed inside a DEMO session.' });
  }
  resetDemoDb();
  res.json({ success: true, message: 'Demo sandbox database reset to sample data.' });
});

// -------------------------------------------------------------
// 2. FACULTY REGISTRATION (NO INSTITUTIONAL PASSKEY REQUIRED)
// -------------------------------------------------------------

apiRouter.post('/auth/register-mentor', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const existingSession = verifyToken(authHeader.split(' ')[1]);
    if (existingSession && existingSession.role === 'STUDENT') {
      return res.status(403).json({
        code: 'ROLE_FORBIDDEN',
        error: 'Access denied. Student accounts cannot register as faculty.',
      });
    }
  }

  const rateKey = `reg-faculty:${getClientIp(req)}`;
  const rateCheck = checkStoreLimit(
    registerAttemptStore,
    rateKey,
    REGISTER_MAX_ATTEMPTS,
    REGISTER_WINDOW_MS
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
    return res.status(429).json({
      code: 'RATE_LIMITED',
      error: `Too many registration attempts. Please try again in ${Math.max(
        1,
        Math.ceil(rateCheck.retryAfterSeconds / 60)
      )} minute(s).`,
    });
  }

  const {
    institutionName,
    name,
    email,
    department,
    departmentId,
    designation,
    loginId,
    password,
    phone,
  } = req.body;

  const cleanName = String(name || '').trim();
  const cleanDeptInput = String(department || departmentId || '').trim();
  const cleanDesignation = String(designation || '').trim();
  const cleanLoginId = String(loginId || '').trim();

  if (
    !cleanName ||
    !email ||
    !cleanDeptInput ||
    !cleanDesignation ||
    !cleanLoginId ||
    !password
  ) {
    recordStoreAttempt(
      registerAttemptStore,
      rateKey,
      REGISTER_MAX_ATTEMPTS,
      REGISTER_WINDOW_MS,
      REGISTER_LOCKOUT_MS
    );
    return res.status(400).json({
      error:
        'All required fields must be filled: Full Name, Department, Designation, Official Email, Login ID, and Password.',
    });
  }

  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const emailCheck = validateEmailAddress(email);
  if (!emailCheck.valid) {
    return res.status(400).json({ code: 'INVALID_EMAIL', error: emailCheck.error });
  }
  const cleanEmail = emailCheck.normalized;

  const db = getDb(false);

  // Prevent duplicate Login ID or Email
  if (db.users.some((u) => u.loginId.toLowerCase() === cleanLoginId.toLowerCase())) {
    return res.status(409).json({
      code: 'DUPLICATE_LOGIN_ID',
      error: `Login ID '${cleanLoginId}' is already taken. Please choose a different Login ID.`,
    });
  }
  if (
    db.users.some((u) => u.email.toLowerCase() === cleanEmail) ||
    db.mentors.some((m) => m.email.toLowerCase() === cleanEmail)
  ) {
    return res.status(409).json({
      code: 'DUPLICATE_EMAIL',
      error: `An account with email '${cleanEmail}' already exists.`,
    });
  }

  registerAttemptStore.delete(rateKey);

  const targetInstitutionName =
    String(institutionName || '').trim() ||
    process.env.DEFAULT_INSTITUTION_NAME?.trim() ||
    'Primary Institution';
  const institution = resolveOrCreateInstitution(db, targetInstitutionName);
  const { departmentId: resolvedDeptId, departmentName: resolvedDeptName } =
    resolveOrCreateDepartmentForInstitution(db, institution.id, cleanDeptInput);

  const nowIso = new Date().toISOString();
  const today = nowIso.split('T')[0];

  const userId = `user-mentor-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const mentorId = `mentor-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
  const passwordHash = hashPassword(password);

  const newUser: DbUser = {
    id: userId,
    loginId: cleanLoginId,
    passwordHash,
    name: cleanName,
    email: cleanEmail,
    phone: phone?.trim() || '',
    role: 'FACULTY_MENTOR',
    institutionId: institution.id,
    institutionName: institution.name,
    departmentId: resolvedDeptId,
    departmentName: resolvedDeptName,
    designation: cleanDesignation,
    active: true,
    emailVerified: true,
    createdAt: today,
  };

  const newMentor: DbMentor = {
    id: mentorId,
    userId,
    institutionId: institution.id,
    institutionName: institution.name,
    name: cleanName,
    loginId: cleanLoginId,
    email: cleanEmail,
    phone: newUser.phone || '',
    departmentId: resolvedDeptId,
    departmentName: resolvedDeptName,
    designation: cleanDesignation,
    maxMentees: 120,
    active: true,
    allowAddStudents: true,
    assignedClasses: [],
  };

  db.users.push(newUser);
  db.mentors.push(newMentor);
  saveDb(db, false);

  recordBackendAuditLog(
    {
      userId,
      loginId: cleanLoginId,
      role: 'FACULTY_MENTOR',
      institutionId: institution.id,
      institutionName: institution.name,
      departmentId: resolvedDeptId,
      isDemo: false,
      exp: 0,
    },
    'REGISTER',
    'Mentors',
    mentorId,
    newMentor.name,
    `Faculty registered under institution "${institution.name}" (${cleanEmail})`
  );

  const token = generateToken({
    userId: newUser.id,
    loginId: newUser.loginId,
    role: 'FACULTY_MENTOR',
    institutionId: institution.id,
    institutionName: institution.name,
    departmentId: resolvedDeptId,
    isDemo: false,
  });

  res.status(201).json({
    success: true,
    token,
    user: sanitizeUser(newUser),
    mentor: newMentor,
    institution,
    message: `Faculty Mentor account for "${newMentor.name}" registered under ${institution.name}! Please sign in.`,
  });
});

// -------------------------------------------------------------
// 3. AUTHENTICATION (ONLY FACULTY_MENTOR & STUDENT)
// -------------------------------------------------------------

apiRouter.post('/auth/login', (req, res) => {
  const { loginId, password, expectedRole, institutionName } = req.body;
  if (!loginId || !password) {
    return res.status(400).json({ error: 'Login ID / Email and password are required.' });
  }

  if (expectedRole && expectedRole !== 'FACULTY_MENTOR' && expectedRole !== 'STUDENT') {
    return res.status(403).json({
      code: 'UNSUPPORTED_ROLE',
      error: 'Only Faculty / Mentor and Student / Mentee accounts are supported in this portal.',
    });
  }

  const cleanLoginId = String(loginId).trim();
  const cleanInstSlug = institutionName ? normalizeInstitutionSlug(String(institutionName)) : '';

  const rateStatus = checkLoginRateLimit(req, cleanLoginId);
  if (!rateStatus.allowed) {
    const retryMins = Math.max(1, Math.ceil(rateStatus.retryAfterSeconds / 60));
    res.setHeader('Retry-After', String(rateStatus.retryAfterSeconds));
    return res.status(429).json({
      code: 'RATE_LIMITED',
      error: `Too many failed sign-in attempts. Access temporarily locked for ${retryMins} minute(s).`,
    });
  }

  const db = getDb(false);
  const eligibleUsers = db.users.filter((u) => u.role === 'FACULTY_MENTOR' || u.role === 'STUDENT');

  // 1. Exact email match first (globally unique)
  let matches = eligibleUsers.filter((u) => u.email.toLowerCase() === cleanLoginId.toLowerCase());

  // 2. Fallback to Login ID or Student USN match
  if (matches.length === 0) {
    matches = eligibleUsers.filter((u) => {
      if (u.loginId.toLowerCase() === cleanLoginId.toLowerCase()) return true;
      if (u.role === 'STUDENT') {
        const stud = db.students.find((s) => s.userId === u.id);
        return Boolean(stud && stud.usn.toLowerCase() === cleanLoginId.toLowerCase());
      }
      return false;
    });
  }

  // Filter by expectedRole when multiple accounts could share a string across roles
  if (expectedRole && matches.length > 1) {
    const roleFiltered = matches.filter((u) => u.role === expectedRole);
    if (roleFiltered.length > 0) matches = roleFiltered;
  }

  // Filter by optional institutionName when provided
  if (cleanInstSlug && matches.length > 0) {
    matches = matches.filter((u) => normalizeInstitutionSlug(u.institutionName || '') === cleanInstSlug);
  }

  if (matches.length > 1) {
    return res.status(409).json({
      code: 'MULTIPLE_INSTITUTIONS',
      requiresInstitution: true,
      error:
        'This USN / Login ID exists in more than one institution. Please sign in using your Email Address or enter your College / Institution Name.',
    });
  }

  const user = matches[0];
  if (!user) {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(401).json({
      code: 'ACCOUNT_NOT_FOUND',
      error: 'Invalid credentials or user account does not exist.',
    });
  }

  if (expectedRole === 'FACULTY_MENTOR' && user.role !== 'FACULTY_MENTOR') {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(403).json({
      code: 'ROLE_MISMATCH',
      error: 'Access denied. Please sign in through the Student / Mentee portal for student accounts.',
    });
  }
  if (expectedRole === 'STUDENT' && user.role !== 'STUDENT') {
    recordFailedLoginAttempt(req, cleanLoginId);
    return res.status(403).json({
      code: 'ROLE_MISMATCH',
      error: 'Access denied. Please sign in through the Faculty / Mentor portal for faculty accounts.',
    });
  }

  if (!user.active) {
    return res.status(403).json({
      code: 'ACCOUNT_DEACTIVATED',
      error: 'This account has been deactivated.',
    });
  }

  const mentorProfile =
    user.role === 'FACULTY_MENTOR'
      ? db.mentors.find((m) => m.userId === user.id && m.institutionId === user.institutionId)
      : undefined;
  if (user.role === 'FACULTY_MENTOR' && (!mentorProfile || !mentorProfile.active)) {
    return res.status(403).json({
      code: 'ACCOUNT_DEACTIVATED',
      error: 'Your faculty account has been deactivated.',
    });
  }

  const studentProfile =
    user.role === 'STUDENT'
      ? db.students.find((s) => s.userId === user.id && s.institutionId === user.institutionId)
      : undefined;
  if (user.role === 'STUDENT' && studentProfile && !studentProfile.active) {
    return res.status(403).json({
      code: 'ACCOUNT_DEACTIVATED',
      error: 'This student account has been deactivated. Please contact your faculty mentor.',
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
      error: 'Invalid login credentials. Please verify your Email / Login ID and password.',
    });
  }

  if (isLegacyPasswordHash(user.passwordHash)) {
    user.passwordHash = hashPassword(String(password));
    saveDb(db, false);
  }

  resetLoginAttempts(req, cleanLoginId);

  const token = generateToken({
    userId: user.id,
    loginId: user.loginId,
    role: user.role as 'FACULTY_MENTOR' | 'STUDENT',
    institutionId: user.institutionId,
    institutionName: user.institutionName,
    departmentId: user.departmentId,
    isDemo: false,
  });

  recordBackendAuditLog(
    {
      userId: user.id,
      loginId: user.loginId,
      role: user.role as 'FACULTY_MENTOR' | 'STUDENT',
      institutionId: user.institutionId,
      institutionName: user.institutionName,
      departmentId: user.departmentId,
      isDemo: false,
      exp: 0,
    },
    'LOGIN',
    'Auth',
    user.id,
    user.name,
    `Authenticated successfully (${user.institutionName})`
  );

  res.json({
    success: true,
    isDemo: false,
    token,
    user: sanitizeUser(user),
    mentor: mentorProfile,
    student: studentProfile,
    message: `Welcome back, ${user.name}!`,
  });
});

// Self-service Faculty Mentor Deregistration (own account within own institution only)
apiRouter.post('/auth/deregister-mentor', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const requester = req.user!;
  const isDemo = Boolean(requester.isDemo);
  const db = getDb(isDemo);

  const mentorIndex = db.mentors.findIndex(
    (m) => m.userId === requester.userId && m.institutionId === requester.institutionId
  );
  const mentor = mentorIndex !== -1 ? db.mentors[mentorIndex] : null;

  if (!mentor) {
    return res.status(404).json({ error: 'Faculty mentor record not found.' });
  }

  db.students.forEach((s) => {
    if (s.institutionId === requester.institutionId && s.mentorId === mentor.id) {
      s.mentorId = '';
    }
  });

  db.mentoringSessions = db.mentoringSessions.filter(
    (ms) => !(ms.institutionId === requester.institutionId && ms.mentorId === mentor.id)
  );
  db.actionPlans = db.actionPlans.filter(
    (ap) => !(ap.institutionId === requester.institutionId && ap.mentorId === mentor.id)
  );
  db.mentors.splice(mentorIndex, 1);
  db.users = db.users.filter((u) => u.id !== mentor.userId);

  saveDb(db, isDemo);

  recordBackendAuditLog(
    requester,
    'DELETE',
    'Mentors',
    mentor.id,
    mentor.name,
    `Faculty mentor deregistered own account (${requester.institutionName})`
  );

  res.json({
    success: true,
    message: 'Faculty mentor account has been deleted and deregistered.',
  });
});

// Student Self-Registration is STRICTLY DISABLED
apiRouter.post('/auth/register-student', (_req, res) => {
  return res.status(403).json({
    code: 'SELF_REGISTRATION_DISABLED',
    error: 'Student self-registration is disabled. Only registered Faculty / Mentors can create student accounts.',
  });
});

apiRouter.get('/auth/me', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb(Boolean(req.user?.isDemo));
  const user = db.users.find((u) => u.id === req.user?.userId && u.institutionId === req.user?.institutionId);
  if (!user) {
    return res.status(404).json({ error: 'User record not found.' });
  }
  res.json({ user: sanitizeUser(user, { isDemo: Boolean(req.user?.isDemo) }) });
});

// Self-Service Password Change for authenticated Faculty (students remain read-only; disabled in Demo Sandbox)
apiRouter.post(
  '/auth/change-password',
  authenticate,
  requireRole(['FACULTY_MENTOR']),
  (req: AuthenticatedRequest, res: Response) => {
    const requester = req.user!;
    if (requester.isDemo) {
      return res.status(403).json({
        error: 'Password changes are disabled in Demo Sandbox mode.',
      });
    }

    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({
        error: 'New password must be at least 6 characters long.',
      });
    }

    if (String(currentPassword) === String(newPassword)) {
      return res.status(400).json({
        error: 'New password must be different from your current password.',
      });
    }

    const db = getDb(false);
    const user = db.users.find(
      (u) => u.id === requester.userId && u.institutionId === requester.institutionId
    );
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    if (!verifyPassword(String(currentPassword), user.passwordHash)) {
      return res.status(401).json({
        error: 'Current password is incorrect. Please verify and try again.',
      });
    }

    user.passwordHash = hashPassword(String(newPassword));
    user.passwordChangedAt = new Date().toISOString();
    saveDb(db, false);

    recordBackendAuditLog(
      requester,
      'CHANGE_PASSWORD',
      'Auth',
      user.id,
      user.name,
      'Faculty mentor updated own password securely'
    );

    res.json({
      success: true,
      message: 'Your password has been updated securely.',
    });
  }
);

// Apply strict student read-only guard on all authenticated routes below
apiRouter.use(enforceStudentReadOnly);

// -------------------------------------------------------------
// 4. INSTITUTION-SCOPED DEPARTMENTS & SUBJECTS (FACULTY ONLY)
// -------------------------------------------------------------

apiRouter.post('/departments', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { code, name, headOfDepartment } = req.body;
  if (!code || !name) {
    return res.status(400).json({ error: 'Department code and name are required.' });
  }

  const db = getDb(isDemo);
  const cleanCode = String(code).trim().toUpperCase();
  const duplicate = db.departments.some(
    (d) => (!d.institutionId || d.institutionId === user.institutionId) && d.code.toUpperCase() === cleanCode
  );
  if (duplicate) {
    return res.status(409).json({ error: `Department '${cleanCode}' already exists for your institution.` });
  }

  const newDept = {
    id: `dept-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    institutionId: user.institutionId,
    code: cleanCode,
    name: String(name).trim(),
    headOfDepartment: headOfDepartment?.trim() || '',
    active: true,
    createdAt: new Date().toISOString().split('T')[0],
  };

  db.departments.push(newDept);
  saveDb(db, isDemo);

  recordBackendAuditLog(user, 'CREATE', 'Departments', newDept.id, newDept.name, `Created department ${cleanCode}`);
  res.status(201).json({ success: true, department: newDept });
});

apiRouter.post('/subjects', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { code, name, semester, branchId, departmentId, credits } = req.body;
  if (!code || !name) {
    return res.status(400).json({ error: 'Subject code and name are required.' });
  }
  const db = getDb(isDemo);
  const newSubject = {
    id: `sub-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    institutionId: user.institutionId,
    code: String(code).trim(),
    name: String(name).trim(),
    semester: Number(semester) || 4,
    branchId: branchId || 'br-ise',
    departmentId: departmentId || user.departmentId || 'dept-ise',
    credits: Number(credits) || 4,
  };
  db.subjects.push(newSubject);
  saveDb(db, isDemo);
  recordBackendAuditLog(user, 'CREATE', 'Departments', newSubject.id, newSubject.name, `Added subject ${newSubject.code}`);
  res.status(201).json({ success: true, subject: newSubject });
});

// -------------------------------------------------------------
// 5. STUDENT ACCOUNT CREATION & MANAGEMENT (FACULTY-SCOPED)
// -------------------------------------------------------------

apiRouter.get('/students', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const isDemo = Boolean(req.user?.isDemo);
  const db = getDb(isDemo);
  const user = req.user!;

  if (user.role === 'STUDENT') {
    const selfStudent = db.students.find(
      (s) => s.institutionId === user.institutionId && s.userId === user.userId
    );
    return res.json({ students: selfStudent ? [selfStudent] : [] });
  }

  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  if (!mentor) return res.json({ students: [] });

  const assignedStudents = db.students.filter((s) => {
    if (s.institutionId !== user.institutionId) return false;
    if (s.mentorId === mentor.id) return true;
    return mentor.assignedClasses.some(
      (c) => c.batchId === s.batchId && c.sectionId === s.sectionId && c.semester === s.semester
    );
  });

  return res.json({ students: assignedStudents });
});

apiRouter.post('/students', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const db = getDb(isDemo);

  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId && m.active
  );
  if (!mentor || mentor.allowAddStudents === false) {
    return res.status(403).json({ error: 'Forbidden: You are not authorized to create student accounts.' });
  }

  const currentCount = db.students.filter(
    (s) => s.institutionId === user.institutionId && s.mentorId === mentor.id
  ).length;
  const cap = mentor.maxMentees || 120;
  if (currentCount >= cap) {
    return res.status(400).json({
      error: `Mentor capacity reached: Maximum ${cap} students allowed (${currentCount}/${cap}).`,
    });
  }

  const {
    usn,
    name,
    email,
    phone,
    department,
    departmentId,
    branchId,
    batchId,
    sectionId,
    semester,
    parentName,
    parentPhone,
    password,
    initialPassword,
  } = req.body;

  if (!usn || !name || !email) {
    return res.status(400).json({ error: 'Student Name, USN / Roll Number, and Email are mandatory.' });
  }

  const cleanUsn = String(usn).trim().toUpperCase();
  const cleanName = String(name).trim();
  const emailCheck = validateEmailAddress(email);
  if (!emailCheck.valid) {
    return res.status(400).json({ error: emailCheck.error });
  }
  const cleanEmail = emailCheck.normalized;

  // Enforce USN uniqueness within the institution and Email uniqueness globally
  if (
    db.students.some(
      (s) => s.institutionId === user.institutionId && s.usn.toUpperCase() === cleanUsn
    )
  ) {
    return res.status(409).json({
      error: `A student with USN '${cleanUsn}' already exists in ${mentor.institutionName}.`,
    });
  }
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({
      error: `An account with email '${cleanEmail}' already exists.`,
    });
  }

  const customPass = String(password || initialPassword || '').trim();
  if (customPass && customPass.length < 6) {
    return res.status(400).json({ error: 'Student initial password must be at least 6 characters long.' });
  }
  const rawPassword = customPass || generateInitialStudentPassword(10);

  const deptInput = String(department || departmentId || mentor.departmentId || '').trim();
  const { departmentId: resolvedDeptId, departmentName: resolvedDeptName } =
    resolveOrCreateDepartmentForInstitution(db, user.institutionId, deptInput);

  const newUserId = `user-stud-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newStudId = `stud-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;

  const newStudentUser: DbUser = {
    id: newUserId,
    loginId: cleanUsn,
    passwordHash: hashPassword(rawPassword),
    name: cleanName,
    email: cleanEmail,
    phone: phone?.trim() || '',
    role: 'STUDENT',
    institutionId: user.institutionId,
    institutionName: mentor.institutionName,
    departmentId: resolvedDeptId,
    departmentName: resolvedDeptName,
    branchId: branchId || 'br-ise',
    active: true,
    isDemo,
    createdAt: new Date().toISOString().split('T')[0],
  };

  const newStudent = {
    id: newStudId,
    userId: newUserId,
    institutionId: user.institutionId,
    institutionName: mentor.institutionName,
    usn: cleanUsn,
    name: cleanName,
    email: cleanEmail,
    phone: newStudentUser.phone || '',
    departmentId: resolvedDeptId,
    departmentName: resolvedDeptName,
    branchId: branchId || 'br-ise',
    batchId: batchId || 'batch-2023',
    sectionId: sectionId || 'sec-a',
    semester: Number(semester) || 4,
    mentorId: mentor.id,
    active: true,
    parentName: parentName?.trim(),
    parentPhone: parentPhone?.trim(),
    admissionDate: new Date().toISOString().split('T')[0],
  };

  db.users.push(newStudentUser);
  db.students.push(newStudent);
  saveDb(db, isDemo);

  recordBackendAuditLog(
    user,
    'CREATE_STUDENT',
    'Students',
    newStudId,
    `${cleanUsn} - ${cleanName}`,
    `Created student account under ${mentor.institutionName} with hashed credentials`
  );

  res.status(201).json({
    success: true,
    student: newStudent,
    generatedCredentials: {
      usn: cleanUsn,
      email: cleanEmail,
      initialPassword: rawPassword,
      institutionName: mentor.institutionName,
    },
    message: `Student account created for ${cleanName} (${cleanUsn}). Share the initial login credentials with the student.`,
  });
});

apiRouter.post('/mentor/students/bulk-import', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const requester = req.user!;
  const isDemo = Boolean(requester.isDemo);
  const { records } = req.body;
  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'Student records array is required.' });
  }

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === requester.userId && m.institutionId === requester.institutionId && m.active
  );
  if (!mentor) {
    return res.status(404).json({ error: 'Authorized faculty mentor record not found for your institution.' });
  }

  const currentCount = db.students.filter(
    (s) => s.institutionId === requester.institutionId && s.mentorId === mentor.id
  ).length;
  const cap = mentor.maxMentees || 120;
  let remainingSlots = cap - currentCount;
  if (remainingSlots <= 0) {
    return res.status(400).json({
      error: `Mentor capacity reached: Maximum ${cap} students allowed (${currentCount}/${cap}).`,
    });
  }

  let imported = 0;
  const errors: string[] = [];
  const createdStudents: any[] = [];
  const createdCredentials: { usn: string; name: string; email: string; initialPassword: string }[] = [];
  const today = new Date().toISOString().split('T')[0];

  records.forEach((row: any, i: number) => {
    if (remainingSlots <= 0) {
      errors.push(`Row ${i + 1}: Mentor quota limit reached (${cap} students max).`);
      return;
    }
    const cleanUsn = String(row.usn || '').trim().toUpperCase();
    const cleanName = String(row.name || '').trim();
    const rawEmailInput = String(row.email || '').trim().toLowerCase();

    if (!cleanUsn || !cleanName) {
      errors.push(`Row ${i + 1}: Student Name and USN are required.`);
      return;
    }

    const emailCheck = validateEmailAddress(
      rawEmailInput || `${cleanUsn.toLowerCase()}@${normalizeInstitutionSlug(mentor.institutionName) || 'college'}.edu`
    );
    if (!emailCheck.valid) {
      errors.push(`Row ${i + 1}: Invalid email address.`);
      return;
    }
    const cleanEmail = emailCheck.normalized;

    if (
      db.students.some(
        (s) => s.institutionId === requester.institutionId && s.usn.toUpperCase() === cleanUsn
      )
    ) {
      errors.push(`Row ${i + 1}: Student USN '${cleanUsn}' already exists in ${mentor.institutionName}.`);
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      errors.push(`Row ${i + 1}: Email '${cleanEmail}' is already in use.`);
      return;
    }

    const customPass = String(row.password || '').trim();
    const rawPassword = customPass.length >= 6 ? customPass : generateInitialStudentPassword(10);

    const { departmentId: resolvedDeptId, departmentName: resolvedDeptName } =
      resolveOrCreateDepartmentForInstitution(
        db,
        requester.institutionId,
        String(row.department || mentor.departmentId || '')
      );

    const userId = `user-stud-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`;
    const studentId = `stud-${Date.now()}-${i}`;

    const newUser: DbUser = {
      id: userId,
      loginId: cleanUsn,
      passwordHash: hashPassword(rawPassword),
      name: cleanName,
      email: cleanEmail,
      phone: row.phone?.trim() || '',
      role: 'STUDENT',
      institutionId: requester.institutionId,
      institutionName: mentor.institutionName,
      departmentId: resolvedDeptId,
      departmentName: resolvedDeptName,
      branchId: row.branch || 'br-ise',
      active: true,
      isDemo,
      createdAt: today,
    };

    const newStud = {
      id: studentId,
      userId,
      institutionId: requester.institutionId,
      institutionName: mentor.institutionName,
      usn: cleanUsn,
      name: cleanName,
      email: cleanEmail,
      phone: newUser.phone || '',
      departmentId: resolvedDeptId,
      departmentName: resolvedDeptName,
      branchId: row.branch || 'br-ise',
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
    createdCredentials.push({
      usn: cleanUsn,
      name: cleanName,
      email: cleanEmail,
      initialPassword: rawPassword,
    });
    remainingSlots--;
    imported++;
  });

  if (imported > 0) {
    saveDb(db, isDemo);
    recordBackendAuditLog(
      requester,
      'IMPORT_CREDENTIALS',
      'Students',
      mentor.id,
      mentor.name,
      `Faculty mentor provisioned ${imported} assigned student accounts under ${mentor.institutionName}`
    );
  }

  res.status(201).json({
    success: true,
    imported,
    errors,
    students: createdStudents,
    createdCredentials,
  });
});

apiRouter.put('/students/:id', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { id } = req.params;
  const db = getDb(isDemo);

  if (!isMentorAuthorizedForStudent(user.userId, id, user.institutionId, isDemo)) {
    return res.status(403).json({
      error: 'Forbidden: You can only update students assigned to you within your institution.',
    });
  }

  const studentIdx = db.students.findIndex(
    (s) => s.id === id && s.institutionId === user.institutionId
  );
  if (studentIdx === -1) {
    return res.status(404).json({ error: 'Student record not found.' });
  }

  const existing = db.students[studentIdx];
  const updates = { ...req.body };
  delete updates.id;
  delete updates.userId;
  delete updates.institutionId;
  delete updates.institutionName;
  delete updates.mentorId;

  db.students[studentIdx] = { ...existing, ...updates };

  const userIdx = db.users.findIndex((u) => u.id === existing.userId);
  if (userIdx !== -1) {
    if (updates.name) db.users[userIdx].name = String(updates.name).trim();
    if (updates.email) db.users[userIdx].email = String(updates.email).trim().toLowerCase();
    if (updates.phone !== undefined) db.users[userIdx].phone = String(updates.phone || '').trim();
  }

  saveDb(db, isDemo);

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
// 6. ATTENDANCE & OFFLINE SYNC (STRICT INSTITUTION & MENTOR CHECKS)
// -------------------------------------------------------------

apiRouter.get('/attendance', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const isDemo = Boolean(req.user?.isDemo);
  const db = getDb(isDemo);
  const user = req.user!;

  if (user.role === 'STUDENT') {
    const student = db.students.find(
      (s) => s.institutionId === user.institutionId && s.userId === user.userId
    );
    return res.json({
      attendance: student
        ? db.attendance.filter((a) => a.studentId === student.id && (!a.institutionId || a.institutionId === user.institutionId))
        : [],
    });
  }

  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  if (!mentor) return res.json({ attendance: [] });

  const assignedIds = new Set(
    db.students
      .filter(
        (s) =>
          s.institutionId === user.institutionId &&
          (s.mentorId === mentor.id ||
            mentor.assignedClasses.some(
              (c) => c.batchId === s.batchId && c.sectionId === s.sectionId && c.semester === s.semester
            ))
      )
      .map((s) => s.id)
  );

  const relevant = db.attendance.filter(
    (a) => assignedIds.has(a.studentId) && (!a.institutionId || a.institutionId === user.institutionId)
  );
  return res.json({ attendance: relevant });
});

apiRouter.post('/attendance', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { subjectId, date, entries, batchId, sectionId, semester } = req.body;
  if (!subjectId || !date || !Array.isArray(entries)) {
    return res.status(400).json({ error: 'Subject ID, date, and entries array are required.' });
  }

  for (const e of entries) {
    if (!isMentorAuthorizedForStudent(user.userId, e.studentId, user.institutionId, isDemo)) {
      return res.status(403).json({
        error: 'Forbidden: You can only manage attendance records for your assigned students within your institution.',
      });
    }
  }

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  if (!mentor) {
    return res.status(403).json({ error: 'Mentor profile not found.' });
  }

  const studentIdsInBatch = entries.map((e: any) => e.studentId);
  db.attendance = db.attendance.filter(
    (a) => !(a.subjectId === subjectId && a.date === date && studentIdsInBatch.includes(a.studentId))
  );

  const newEntries = entries.map((e: any, idx: number) => ({
    id: `att-${Date.now()}-${idx}`,
    institutionId: user.institutionId,
    studentId: e.studentId,
    subjectId,
    date,
    status: e.status,
    markedByMentorId: mentor.id,
    batchId: batchId || 'batch-2023',
    sectionId: sectionId || 'sec-a',
    semester: Number(semester) || 4,
  }));

  db.attendance.push(...newEntries);
  saveDb(db, isDemo);

  recordBackendAuditLog(
    user,
    'MARK_ATTENDANCE',
    'Attendance',
    subjectId,
    `Attendance on ${date}`,
    `Recorded attendance for ${newEntries.length} assigned students`
  );

  res.json({ success: true, count: newEntries.length, entries: newEntries, message: `Recorded attendance for ${newEntries.length} students.` });
});

apiRouter.post('/attendance/bulk', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { entries } = req.body;
  if (!Array.isArray(entries)) {
    return res.status(400).json({ error: 'entries array is required.' });
  }

  for (const e of entries) {
    if (!isMentorAuthorizedForStudent(user.userId, e.studentId, user.institutionId, isDemo)) {
      return res.status(403).json({
        error: 'Forbidden: Bulk attendance contains students not assigned to you in your institution.',
      });
    }
  }

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  let inserted = 0;

  entries.forEach((e: any, idx: number) => {
    if (!e.studentId || !e.subjectId || !e.date || !e.status) return;
    db.attendance = db.attendance.filter(
      (a) => !(a.studentId === e.studentId && a.subjectId === e.subjectId && a.date === e.date)
    );
    db.attendance.push({
      id: e.id || `att-bulk-${Date.now()}-${idx}`,
      institutionId: user.institutionId,
      studentId: e.studentId,
      subjectId: e.subjectId,
      subjectCode: e.subjectCode,
      subjectName: e.subjectName,
      date: e.date,
      status: e.status,
      markedByMentorId: mentor?.id || user.userId,
      batchId: e.batchId || 'batch-2023',
      sectionId: e.sectionId || 'sec-a',
      semester: Number(e.semester) || 4,
    });
    inserted++;
  });

  saveDb(db, isDemo);
  recordBackendAuditLog(user, 'IMPORT_ATTENDANCE', 'Attendance', `bulk-${Date.now()}`, 'Attendance Bulk Import', `Imported ${inserted} attendance records`);
  res.json({ success: true, count: inserted });
});

apiRouter.post('/attendance/sync', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { batches } = req.body;
  if (!Array.isArray(batches) || batches.length === 0) {
    return res.json({ success: true, syncedBatches: 0, insertedEntries: 0, message: 'No batches to synchronize.' });
  }

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  let inserted = 0;
  let updated = 0;
  let duplicatesSkipped = 0;

  for (const batchItem of batches) {
    const payload = batchItem.payload || batchItem;
    const entries = payload.entries || [];
    const subjectId = payload.subjectId;
    const date = payload.date;

    if (!subjectId || !date || !Array.isArray(entries)) continue;

    for (const ent of entries) {
      if (!isMentorAuthorizedForStudent(user.userId, ent.studentId, user.institutionId, isDemo)) {
        continue;
      }

      const existingIdx = db.attendance.findIndex(
        (a) => a.studentId === ent.studentId && a.subjectId === subjectId && a.date === date
      );

      if (existingIdx >= 0) {
        if (db.attendance[existingIdx].status === ent.status) {
          duplicatesSkipped++;
        } else {
          db.attendance[existingIdx].status = ent.status;
          updated++;
        }
      } else {
        db.attendance.push({
          id: `att-sync-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          institutionId: user.institutionId,
          studentId: ent.studentId,
          subjectId,
          date,
          status: ent.status,
          markedByMentorId: mentor?.id || user.userId,
          batchId: payload.batchId || 'batch-2023',
          sectionId: payload.sectionId || 'sec-a',
          semester: payload.semester || 4,
        });
        inserted++;
      }
    }
  }

  saveDb(db, isDemo);

  recordBackendAuditLog(
    user,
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
// 7. IA MARKS & SEMESTER RESULTS (ASSIGNED FACULTY ONLY)
// -------------------------------------------------------------

apiRouter.post('/marks/ia', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { studentId, subjectId, semester, ia1, ia2, ia3, assignment, maxMarksPerIA } = req.body;

  if (!studentId || !subjectId) {
    return res.status(400).json({ error: 'studentId and subjectId are required.' });
  }

  if (!isMentorAuthorizedForStudent(user.userId, studentId, user.institutionId, isDemo)) {
    return res.status(403).json({ error: 'Forbidden: You are not authorized to record marks for this student.' });
  }

  const db = getDb(isDemo);
  const semNum = Number(semester) || 4;
  const ias = [Number(ia1) || 0, Number(ia2) || 0, Number(ia3) || 0].sort((a, b) => b - a);
  const bestTwoAvg = (ias[0] + ias[1]) / 2;
  const bestOfAverage = Number((bestTwoAvg + (Number(assignment) || 0)).toFixed(1));

  const existingIdx = db.iaMarks.findIndex(
    (m) => m.studentId === studentId && m.subjectId === subjectId && m.semester === semNum
  );

  const record = {
    id: existingIdx >= 0 ? db.iaMarks[existingIdx].id : `ia-${Date.now()}`,
    institutionId: user.institutionId,
    studentId,
    subjectId,
    semester: semNum,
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

  saveDb(db, isDemo);

  recordBackendAuditLog(
    user,
    'UPDATE_IA_MARKS',
    'IA Marks',
    record.id,
    `IA Marks: ${subjectId}`,
    `Updated IA marks for student ${studentId} (Best of Avg: ${bestOfAverage})`
  );

  res.json({ success: true, record, message: 'Internal assessment marks recorded successfully.' });
});

apiRouter.post('/marks/ia/bulk', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { records } = req.body;
  if (!Array.isArray(records)) {
    return res.status(400).json({ error: 'records array is required.' });
  }

  for (const r of records) {
    if (!isMentorAuthorizedForStudent(user.userId, r.studentId, user.institutionId, isDemo)) {
      return res.status(403).json({
        error: 'Forbidden: Bulk IA upload contains students not assigned to you.',
      });
    }
  }

  const db = getDb(isDemo);
  let count = 0;
  records.forEach((r: any, idx: number) => {
    if (!r.studentId || !r.subjectId) return;
    const semNum = Number(r.semester) || 4;
    const ias = [Number(r.ia1) || 0, Number(r.ia2) || 0, Number(r.ia3) || 0].sort((a, b) => b - a);
    const bestOfAverage = Number(((ias[0] + ias[1]) / 2 + (Number(r.assignment) || 0)).toFixed(1));
    const existingIdx = db.iaMarks.findIndex(
      (m) => m.studentId === r.studentId && m.subjectId === r.subjectId && m.semester === semNum
    );
    const rec = {
      id: existingIdx >= 0 ? db.iaMarks[existingIdx].id : `ia-${Date.now()}-${idx}`,
      institutionId: user.institutionId,
      studentId: r.studentId,
      subjectId: r.subjectId,
      semester: semNum,
      ia1: Number(r.ia1) || 0,
      ia2: Number(r.ia2) || 0,
      ia3: Number(r.ia3) || 0,
      assignment: Number(r.assignment) || 0,
      maxMarksPerIA: Number(r.maxMarksPerIA) || 30,
      bestOfAverage,
      updatedAt: new Date().toISOString().split('T')[0],
      markedByMentorId: user.userId,
    };
    if (existingIdx >= 0) db.iaMarks[existingIdx] = rec;
    else db.iaMarks.push(rec);
    count++;
  });

  saveDb(db, isDemo);
  recordBackendAuditLog(user, 'IMPORT_IA_MARKS', 'IA Marks', `bulk-${Date.now()}`, 'IA Marks Bulk Import', `Saved ${count} IA marks records`);
  res.json({ success: true, count });
});

apiRouter.post('/marks/semester', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { studentId, subjectId, semester, internalMarks, externalMarks, credits } = req.body;

  if (!studentId || !subjectId || !semester) {
    return res.status(400).json({ error: 'studentId, subjectId, and semester are required.' });
  }

  if (!isMentorAuthorizedForStudent(user.userId, studentId, user.institutionId, isDemo)) {
    return res.status(403).json({
      error: 'Forbidden: You are not authorized to add or edit semester results for unassigned students.',
    });
  }

  const db = getDb(isDemo);
  const student = db.students.find(
    (s) => s.id === studentId && s.institutionId === user.institutionId
  );
  if (!student) {
    return res.status(404).json({ error: 'Student not found in your institution.' });
  }

  const cie = Math.max(0, Math.min(50, Number(internalMarks) || 0));
  const see = Math.max(0, Math.min(50, Number(externalMarks) || 0));
  const semNum = Number(semester) || 4;
  const credNum = Math.max(1, Number(credits) || 4);
  const { totalMarks, grade, gradePoint } = calculateVtuGrade(cie, see);

  const existingIdx = db.semesterMarks.findIndex(
    (m) => m.studentId === studentId && m.subjectId === subjectId && m.semester === semNum
  );

  const record = {
    id: existingIdx >= 0 ? db.semesterMarks[existingIdx].id : `sem-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    institutionId: user.institutionId,
    studentId,
    subjectId,
    semester: semNum,
    internalMarks: cie,
    externalMarks: see,
    totalMarks,
    grade,
    gradePoint,
    credits: credNum,
    updatedAt: new Date().toISOString().split('T')[0],
    updatedByUserId: user.userId,
  };

  if (existingIdx >= 0) {
    db.semesterMarks[existingIdx] = record;
  } else {
    db.semesterMarks.push(record);
  }

  saveDb(db, isDemo);

  recordBackendAuditLog(
    user,
    'UPDATE_SEMESTER_MARKS',
    'Semester Marks',
    record.id,
    `${student.usn} (${subjectId})`,
    `Saved Semester ${semNum} result: CIE ${cie} + SEE ${see} = ${totalMarks} (Grade ${grade})`
  );

  res.json({ success: true, record, message: 'Semester marks saved to database.' });
});

// -------------------------------------------------------------
// 8. MENTORING SESSIONS, ACTION PLANS, ACTIVITIES & COMMUNICATION
// -------------------------------------------------------------

apiRouter.post('/mentoring/session', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { studentId, date, discussion, problemsConcerns, observation, advice, followUpDate } = req.body;

  if (!studentId) {
    return res.status(400).json({ error: 'studentId is required.' });
  }

  if (!isMentorAuthorizedForStudent(user.userId, studentId, user.institutionId, isDemo)) {
    return res.status(403).json({ error: 'Forbidden: You can only conduct mentoring sessions for your assigned mentees.' });
  }

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  if (!mentor) {
    return res.status(403).json({ error: 'Mentor profile not found.' });
  }

  const newSession = {
    id: `sess-${Date.now()}`,
    institutionId: user.institutionId,
    studentId,
    mentorId: mentor.id,
    date: date || new Date().toISOString().split('T')[0],
    discussion: discussion?.trim() || '',
    problemsConcerns: problemsConcerns?.trim() || '',
    observation: observation?.trim() || '',
    advice: advice?.trim() || '',
    followUpDate: followUpDate || '',
    createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
  };

  db.mentoringSessions.unshift(newSession);
  saveDb(db, isDemo);

  recordBackendAuditLog(user, 'CREATE_SESSION', 'Mentoring', newSession.id, 'Session', `Logged mentoring session with student ${studentId}`);

  res.status(201).json({ success: true, session: newSession, message: 'Mentoring session saved.' });
});

apiRouter.post('/mentoring/action-plan', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { studentId, problem, action, targetDate } = req.body;

  if (!studentId) {
    return res.status(400).json({ error: 'studentId is required.' });
  }

  if (!isMentorAuthorizedForStudent(user.userId, studentId, user.institutionId, isDemo)) {
    return res.status(403).json({ error: 'Forbidden: You can only create action plans for your assigned mentees.' });
  }

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  if (!mentor) {
    return res.status(403).json({ error: 'Mentor profile not found.' });
  }

  const newPlan = {
    id: `actplan-${Date.now()}`,
    institutionId: user.institutionId,
    studentId,
    mentorId: mentor.id,
    problem: problem?.trim() || '',
    action: action?.trim() || '',
    targetDate: targetDate || '',
    status: 'In Progress',
    progressNotes: 'Action plan created by faculty mentor.',
    createdAt: new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
  };

  db.actionPlans.unshift(newPlan);
  saveDb(db, isDemo);

  recordBackendAuditLog(user, 'CREATE_ACTION_PLAN', 'Action Plans', newPlan.id, 'Action Plan', `Created action plan for student ${studentId}`);

  res.status(201).json({ success: true, actionPlan: newPlan, message: 'Action plan created.' });
});

apiRouter.put('/mentoring/action-plan/:id', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { id } = req.params;
  const { status, progressNotes } = req.body;

  const db = getDb(isDemo);
  const plan = db.actionPlans.find(
    (p) => p.id === id && (!p.institutionId || p.institutionId === user.institutionId)
  );
  if (!plan) {
    return res.status(404).json({ error: 'Action plan not found.' });
  }

  if (!isMentorAuthorizedForStudent(user.userId, plan.studentId, user.institutionId, isDemo)) {
    return res.status(403).json({ error: 'Forbidden: You can only update action plans for your assigned mentees.' });
  }

  if (status) plan.status = status;
  if (progressNotes !== undefined) plan.progressNotes = String(progressNotes);
  plan.updatedAt = new Date().toISOString().split('T')[0];

  saveDb(db, isDemo);
  recordBackendAuditLog(user, 'UPDATE_ACTION_PLAN', 'Action Plans', plan.id, 'Action Plan', `Updated action plan status to ${plan.status}`);
  res.json({ success: true, actionPlan: plan });
});

apiRouter.post('/activities', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const db = getDb(isDemo);

  let targetStudentId = req.body.studentId;
  if (user.role === 'STUDENT') {
    const self = db.students.find(
      (s) => s.institutionId === user.institutionId && s.userId === user.userId
    );
    if (!self) {
      return res.status(404).json({ error: 'Student profile not found.' });
    }
    targetStudentId = self.id;
  } else if (user.role === 'FACULTY_MENTOR') {
    if (!isMentorAuthorizedForStudent(user.userId, targetStudentId, user.institutionId, isDemo)) {
      return res.status(403).json({ error: 'Forbidden: Student is not assigned to you.' });
    }
  }

  const newActivity = {
    id: `act-${Date.now()}`,
    institutionId: user.institutionId,
    studentId: targetStudentId,
    category: req.body.category || 'Other Activities',
    activityType: req.body.activityType || 'Technical',
    eventDate: req.body.eventDate || req.body.issueDate || '',
    dateOfParticipation: req.body.dateOfParticipation || req.body.issueDate || '',
    eventCompetitionName: req.body.eventCompetitionName || req.body.title || '',
    title: req.body.title || req.body.eventCompetitionName || 'Activity',
    organization: req.body.organization || '',
    issueDate: req.body.issueDate || req.body.eventDate || new Date().toISOString().split('T')[0],
    description: req.body.description || '',
    proofUrl: req.body.proofUrl || '',
    proofFileName: req.body.proofFileName || 'certificate.pdf',
    proofType: req.body.proofType === 'image' ? 'image' : 'pdf',
    status: 'Pending',
    submittedAt: new Date().toISOString().split('T')[0],
  };

  db.extraActivities.unshift(newActivity);
  saveDb(db, isDemo);

  recordBackendAuditLog(user, 'SUBMIT_ACTIVITY', 'Extra Activities', newActivity.id, newActivity.title, `Submitted extra-curricular activity proof`);
  res.status(201).json({ success: true, activity: newActivity });
});

apiRouter.put('/activities/:id/verify', authenticate, requireRole(['FACULTY_MENTOR']), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const { id } = req.params;
  const { status, remarks } = req.body;

  const db = getDb(isDemo);
  const act = db.extraActivities.find(
    (a) => a.id === id && (!a.institutionId || a.institutionId === user.institutionId)
  );
  if (!act) {
    return res.status(404).json({ error: 'Activity not found.' });
  }

  if (!isMentorAuthorizedForStudent(user.userId, act.studentId, user.institutionId, isDemo)) {
    return res.status(403).json({ error: 'Forbidden: You can only verify activities for your assigned mentees.' });
  }

  const mentor = db.mentors.find(
    (m) => m.userId === user.userId && m.institutionId === user.institutionId
  );
  act.status = status === 'Approved' ? 'Approved' : 'Rejected';
  act.mentorRemarks = remarks || '';
  act.verifiedByMentorId = mentor?.id || user.userId;
  act.verifiedAt = new Date().toISOString().split('T')[0];

  saveDb(db, isDemo);

  recordBackendAuditLog(user, act.status === 'Approved' ? 'APPROVE' : 'REJECT', 'Extra Activities', act.id, act.title, `Marked activity ${act.status}`);
  res.json({ success: true, activity: act });
});

apiRouter.post('/communication', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const db = getDb(isDemo);
  const dbUser = db.users.find((u) => u.id === user.userId && u.institutionId === user.institutionId);
  const { studentId, type, content } = req.body;

  if (!content || !String(content).trim()) {
    return res.status(400).json({ error: 'Message content is required.' });
  }

  let resolvedMentorId = '';
  let resolvedStudentId = studentId;

  if (user.role === 'STUDENT') {
    const self = db.students.find(
      (s) => s.institutionId === user.institutionId && s.userId === user.userId
    );
    if (!self || !self.mentorId) {
      return res.status(403).json({ error: 'You must have an assigned faculty mentor to send a message.' });
    }
    resolvedMentorId = self.mentorId;
    resolvedStudentId = self.id;
  } else if (user.role === 'FACULTY_MENTOR') {
    const mentor = db.mentors.find(
      (m) => m.userId === user.userId && m.institutionId === user.institutionId
    );
    if (!mentor) {
      return res.status(403).json({ error: 'Mentor profile not found.' });
    }
    resolvedMentorId = mentor.id;
    if (resolvedStudentId && !isMentorAuthorizedForStudent(user.userId, resolvedStudentId, user.institutionId, isDemo)) {
      return res.status(403).json({ error: 'Forbidden: Student is not assigned to you.' });
    }
  }

  const msg = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    institutionId: user.institutionId,
    mentorId: resolvedMentorId,
    studentId: type === 'PRIVATE' ? resolvedStudentId : undefined,
    senderId: user.userId,
    senderName: dbUser?.name || user.loginId,
    senderRole: user.role === 'STUDENT' ? 'STUDENT' : 'FACULTY_MENTOR',
    type: user.role === 'STUDENT' ? 'PRIVATE' : type === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
    content: String(content).trim(),
    timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
  };

  db.communicationMessages.push(msg);
  saveDb(db, isDemo);

  res.status(201).json({ success: true, message: msg });
});

// -------------------------------------------------------------
// 9. SYSTEM DATABASE SYNC (STRICTLY TENANT- & ROLE-ISOLATED)
// -------------------------------------------------------------

apiRouter.get('/system/state', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const isDemo = Boolean(user.isDemo);
  const db = getDb(isDemo);

  const userInstitution = db.institutions.find((inst) => inst.id === user.institutionId);
  const sanitizedInstUsers = db.users
    .filter((u) => u.institutionId === user.institutionId && (u.role === 'FACULTY_MENTOR' || u.role === 'STUDENT'))
    .map((u) => sanitizeUser(u, { isDemo }));

  const scopedDepartments = db.departments.filter(
    (d) => !d.institutionId || d.institutionId === user.institutionId
  );
  const scopedSubjects = db.subjects.filter(
    (s) => !s.institutionId || s.institutionId === user.institutionId
  );
  const scopedNotifications = db.notifications.filter(
    (n) => !n.institutionId || n.institutionId === user.institutionId
  );

  let returnedUsers: any[] = [];
  let returnedMentors: any[] = [];
  let returnedStudents: any[] = [];
  let returnedAttendance: any[] = [];
  let returnedIaMarks: any[] = [];
  let returnedSemesterMarks: any[] = [];
  let returnedSessions: any[] = [];
  let returnedPlans: any[] = [];
  let returnedActivities: any[] = [];
  let returnedMessages: any[] = [];
  let returnedAuditLogs: any[] = [];

  if (user.role === 'STUDENT') {
    const selfStudent = db.students.find(
      (s) => s.institutionId === user.institutionId && s.userId === user.userId
    );
    const selfId = selfStudent?.id;

    returnedStudents = selfStudent ? [selfStudent] : [];
    returnedAttendance = selfId
      ? db.attendance.filter((a) => a.studentId === selfId && (!a.institutionId || a.institutionId === user.institutionId))
      : [];
    returnedIaMarks = selfId
      ? db.iaMarks.filter((m) => m.studentId === selfId && (!m.institutionId || m.institutionId === user.institutionId))
      : [];
    returnedSemesterMarks = selfId
      ? db.semesterMarks.filter((m) => m.studentId === selfId && (!m.institutionId || m.institutionId === user.institutionId))
      : [];
    returnedSessions = selfId
      ? db.mentoringSessions.filter((s) => s.studentId === selfId && (!s.institutionId || s.institutionId === user.institutionId))
      : [];
    returnedPlans = selfId
      ? db.actionPlans.filter((p) => p.studentId === selfId && (!p.institutionId || p.institutionId === user.institutionId))
      : [];
    returnedActivities = selfId
      ? db.extraActivities.filter((a) => a.studentId === selfId && (!a.institutionId || a.institutionId === user.institutionId))
      : [];
    returnedMessages = selfId
      ? db.communicationMessages.filter(
          (m) =>
            (!m.institutionId || m.institutionId === user.institutionId) &&
            (m.studentId === selfId ||
              (m.type === 'PUBLIC' && selfStudent?.mentorId && m.mentorId === selfStudent.mentorId))
        )
      : [];
    returnedUsers = sanitizedInstUsers.filter((u) => u.id === user.userId);
    returnedMentors = selfStudent?.mentorId
      ? db.mentors.filter(
          (m) => m.institutionId === user.institutionId && m.id === selfStudent.mentorId
        )
      : [];
    returnedAuditLogs = [];
  } else if (user.role === 'FACULTY_MENTOR') {
    const mentor = db.mentors.find(
      (m) => m.userId === user.userId && m.institutionId === user.institutionId
    );
    if (mentor) {
      returnedMentors = [mentor];
      returnedStudents = db.students.filter((s) => {
        if (s.institutionId !== user.institutionId) return false;
        if (s.mentorId === mentor.id) return true;
        return mentor.assignedClasses.some(
          (c) => c.batchId === s.batchId && c.sectionId === s.sectionId && c.semester === s.semester
        );
      });
      const assignedIds = new Set(returnedStudents.map((s) => s.id));
      const assignedUserIds = new Set(returnedStudents.map((s) => s.userId));

      returnedAttendance = db.attendance.filter(
        (a) => assignedIds.has(a.studentId) && (!a.institutionId || a.institutionId === user.institutionId)
      );
      returnedIaMarks = db.iaMarks.filter(
        (m) => assignedIds.has(m.studentId) && (!m.institutionId || m.institutionId === user.institutionId)
      );
      returnedSemesterMarks = db.semesterMarks.filter(
        (m) => assignedIds.has(m.studentId) && (!m.institutionId || m.institutionId === user.institutionId)
      );
      returnedSessions = db.mentoringSessions.filter(
        (s) => assignedIds.has(s.studentId) && (!s.institutionId || s.institutionId === user.institutionId)
      );
      returnedPlans = db.actionPlans.filter(
        (p) => assignedIds.has(p.studentId) && (!p.institutionId || p.institutionId === user.institutionId)
      );
      returnedActivities = db.extraActivities.filter(
        (a) => assignedIds.has(a.studentId) && (!a.institutionId || a.institutionId === user.institutionId)
      );
      returnedMessages = db.communicationMessages.filter(
        (m) => m.mentorId === mentor.id && (!m.institutionId || m.institutionId === user.institutionId)
      );
      returnedUsers = sanitizedInstUsers.filter(
        (u) => u.id === user.userId || assignedUserIds.has(u.id)
      );
      returnedAuditLogs = db.auditLogs.filter(
        (log) =>
          log.institutionId === user.institutionId &&
          (log.userId === user.userId || assignedIds.has(log.recordId))
      );
    }
  }

  res.json({
    isDemo,
    institution: userInstitution || { id: user.institutionId, name: user.institutionName || 'Institution', slug: '' },
    departments: scopedDepartments,
    branches: db.branches,
    academicYears: db.academicYears,
    batches: db.batches,
    sections: db.sections,
    subjects: scopedSubjects,
    users: returnedUsers,
    mentors: returnedMentors,
    students: returnedStudents,
    attendance: returnedAttendance,
    iaMarks: returnedIaMarks,
    semesterMarks: returnedSemesterMarks,
    extraActivities: returnedActivities,
    mentoringSessions: returnedSessions,
    actionPlans: returnedPlans,
    communicationMessages: returnedMessages,
    auditLogs: returnedAuditLogs,
    notifications: scopedNotifications,
  });
});