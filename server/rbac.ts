import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from './auth';
import type { AuthTokenPayload } from './auth';
import { getDb, saveDb } from './db';

// Extend Express Request type
export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

/**
 * Middleware: Verify Bearer authentication token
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

  req.user = payload;
  next();
}

/**
 * Middleware: Require specific user role(s)
 */
export function requireRole(allowedRoles: string[]) {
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
 * Middleware: Strict Read-Only protection for Student accounts (Requirement 1.C & 2)
 * Blocks any HTTP write method (POST, PUT, PATCH, DELETE) attempted by a student
 */
export function enforceStudentReadOnly(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.user && req.user.role === 'STUDENT') {
    // Specific self-service operation: Students are authorized to select/assign their own Faculty Mentor
    const isMentorSelection = req.path === '/student/select-mentor' || req.originalUrl?.includes('/api/student/select-mentor');
    if (isMentorSelection && req.method === 'POST') {
      return next();
    }

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return res.status(403).json({
        error: 'Forbidden: Student accounts have strictly read-only access. Write operations are blocked at the backend and database level.',
      });
    }
  }
  next();
}

/**
 * Check if a Mentor is authorized to view or edit a specific student (Requirement 1.B)
 */
export function isMentorAuthorizedForStudent(mentorUserId: string, studentId: string): boolean {
  const db = getDb();
  const mentor = db.mentors.find((m) => m.userId === mentorUserId);
  if (!mentor) return false;

  const student = db.students.find((s) => s.id === studentId);
  if (!student) return false;

  // Direct mentor assignment
  if (student.mentorId === mentor.id) {
    return true;
  }

  // Mentor assigned to the student's class / section
  const hasClassAssignment = mentor.assignedClasses.some(
    (c) => c.batchId === student.batchId && c.sectionId === student.sectionId && c.semester === student.semester
  );

  return hasClassAssignment;
}

/**
 * Helper to record an immutable backend audit log
 */
export function recordBackendAuditLog(
  user: AuthTokenPayload,
  action: string,
  module: any,
  recordId: string,
  recordName: string,
  details: string
) {
  const db = getDb();
  const dbUser = db.users.find((u) => u.id === user.userId);
  const newLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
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
  saveDb(db);
}
