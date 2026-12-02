import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from './auth.ts';
import type { AuthTokenPayload, AllowedUserRole } from './auth.ts';
import { getDb, saveDb } from './db.ts';

// Extend Express Request type
export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

/**
 * Middleware: Verify Bearer authentication token, 2-role restriction, active status,
 * and institution binding in the matching DB (live or demo).
 */
export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const token = authHeader.split(' ')[1];
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }

  if (payload.role !== 'FACULTY_MENTOR' && payload.role !== 'STUDENT') {
    return res.status(403).json({ error: 'Forbidden: Unsupported user role.' });
  }

  const db = getDb(Boolean(payload.isDemo));
  const dbUser = db.users.find((u) => u.id === payload.userId);
  if (!dbUser || !dbUser.active) {
    return res.status(403).json({
      code: 'ACCOUNT_DEACTIVATED',
      error: 'Your account access has been revoked or deactivated.',
    });
  }

  if (dbUser.role !== 'FACULTY_MENTOR' && dbUser.role !== 'STUDENT') {
    return res.status(403).json({ error: 'Forbidden: Account role is no longer active.' });
  }

  if (!payload.institutionId || dbUser.institutionId !== payload.institutionId) {
    return res.status(403).json({
      code: 'INSTITUTION_MISMATCH',
      error: 'Session institution mismatch. Please sign in again.',
    });
  }

  if (payload.role === 'FACULTY_MENTOR') {
    const mentor = db.mentors.find(
      (m) => m.userId === payload.userId && m.institutionId === payload.institutionId
    );
    if (!mentor || !mentor.active) {
      return res.status(403).json({
        code: 'ACCOUNT_DEACTIVATED',
        error: 'Your faculty mentor access has been deactivated or revoked.',
      });
    }
  }

  if (payload.role === 'STUDENT') {
    const student = db.students.find(
      (s) => s.userId === payload.userId && s.institutionId === payload.institutionId
    );
    if (student && !student.active) {
      return res.status(403).json({
        code: 'ACCOUNT_DEACTIVATED',
        error: 'Your student account has been deactivated.',
      });
    }
  }

  req.user = payload;
  next();
}

/**
 * Middleware: Require specific user role(s)
 */
export function requireRole(allowedRoles: AllowedUserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: Access restricted. Role '${req.user.role}' is not authorized for this resource.`,
      });
    }

    next();
  };
}

/**
 * Middleware: Strict Read-Only protection for Student accounts.
 * Blocks academic/system writes even if a student crafts direct HTTP requests.
 */
export function enforceStudentReadOnly(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.user && req.user.role === 'STUDENT') {
    const reqPath = req.path || '';
    const fullUrl = req.originalUrl || '';

    const isAllowedSelfService =
      req.method === 'POST' &&
      (reqPath === '/activities' ||
        fullUrl.endsWith('/api/activities') ||
        reqPath === '/communication' ||
        fullUrl.endsWith('/api/communication'));

    if (!isAllowedSelfService && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return res.status(403).json({
        error: 'Forbidden: Student accounts have strictly read-only access to academic records. Modifications are blocked.',
      });
    }
  }
  next();
}

/**
 * Check if a Mentor is authorized to view or edit a specific student.
 * Enforces BOTH same institution AND direct mentorship / assigned class ownership.
 */
export function isMentorAuthorizedForStudent(
  mentorUserId: string,
  studentId: string,
  institutionId: string,
  isDemo = false
): boolean {
  if (!mentorUserId || !studentId || !institutionId) return false;

  const db = getDb(isDemo);
  const mentor = db.mentors.find(
    (m) => m.userId === mentorUserId && m.institutionId === institutionId && m.active
  );
  if (!mentor) return false;

  const student = db.students.find(
    (s) => s.id === studentId && s.institutionId === institutionId
  );
  if (!student) return false;

  if (student.mentorId === mentor.id) {
    return true;
  }

  const hasClassAssignment = mentor.assignedClasses.some(
    (c) =>
      c.batchId === student.batchId &&
      c.sectionId === student.sectionId &&
      c.semester === student.semester
  );

  return hasClassAssignment;
}

/**
 * Helper to record an immutable backend audit log in the appropriate DB (live or demo)
 */
export function recordBackendAuditLog(
  user: AuthTokenPayload,
  action: string,
  module: any,
  recordId: string,
  recordName: string,
  details: string
) {
  const isDemo = Boolean(user.isDemo);
  const db = getDb(isDemo);
  const dbUser = db.users.find((u) => u.id === user.userId);
  const newLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    institutionId: user.institutionId,
    institutionName: user.institutionName || dbUser?.institutionName,
    userId: user.userId,
    userName: dbUser?.name || user.loginId,
    userRole: user.role,
    action,
    module,
    recordId,
    recordName,
    details,
    timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    departmentId: user.departmentId,
  };

  db.auditLogs.unshift(newLog);
  saveDb(db, isDemo);
}