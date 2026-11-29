import React, { createContext, useContext, useState, useEffect } from 'react';
import type {
  User,
  Department,
  Branch,
  AcademicYear,
  Batch,
  Section,
  Subject,
  Mentor,
  Student,
  AttendanceEntry,
  IAMarksRecord,
  SemesterMarksRecord,
  ExtraActivity,
  MentoringSession,
  ActionPlan,
  AuditLog,
  NotificationItem,
  RiskAnalysis,
  UserRole,
  PendingSyncItem,
  CommunicationMessage,
} from '../types';
import {
  STANDARD_COLLEGE_DEPARTMENTS,
  STANDARD_COLLEGE_BRANCHES,
  STANDARD_COLLEGE_BATCHES,
  STANDARD_COLLEGE_SECTIONS,
  STANDARD_COLLEGE_SUBJECTS,
} from '../types';
import { hashPassword, verifyPassword } from '../services/security';

interface AppContextType {
  currentUser: User | null;
  currentRole: UserRole | null;
  departments: Department[];
  branches: Branch[];
  academicYears: AcademicYear[];
  batches: Batch[];
  sections: Section[];
  subjects: Subject[];
  users: User[];
  mentors: Mentor[];
  students: Student[];
  attendance: AttendanceEntry[];
  iaMarks: IAMarksRecord[];
  semesterMarks: SemesterMarksRecord[];
  extraActivities: ExtraActivity[];
  mentoringSessions: MentoringSession[];
  actionPlans: ActionPlan[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  communicationMessages: CommunicationMessage[];
  
  // Auth & Role
  loginAdmin: (loginId: string, password: string) => Promise<{ success: boolean; message: string }> | { success: boolean; message: string };
  loginMentor: (loginId: string, password: string) => Promise<{ success: boolean; message: string }>;
  loginStudent: (usn: string, password: string) => Promise<{ success: boolean; message: string }> | { success: boolean; message: string };
  registerMentor: (data: {
    name: string;
    loginId: string;
    password: string;
    passkey: string;
    email: string;
    phone?: string;
    departmentId: string;
    designation?: string;
  }) => Promise<{ success: boolean; message: string }>;
  registerStudent: (data: {
    usn: string;
    name: string;
    password: string;
    email: string;
    phone?: string;
    departmentId: string;
    branchId?: string;
    batchId?: string;
    sectionId?: string;
    semester?: number;
    mentorId: string;
    parentName?: string;
    parentPhone?: string;
  }) => Promise<{ success: boolean; message: string }>;
  logout: () => void;
  switchUserRole: (userId: string) => void;

  // Account Management & RBAC (Requirement 1, 2)
  createAccount: (data: {
    loginId: string;
    password: string;
    name: string;
    role: UserRole;
    email: string;
    phone?: string;
    departmentId: string;
    branchId?: string;
    designation?: string;
    batchId?: string;
    sectionId?: string;
    semester?: number;
    mentorId?: string;
    allowAddStudents?: boolean;
  }) => Promise<{ success: boolean; message: string }>;
  resetUserPassword: (userId: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  toggleUserActive: (userId: string) => void;
  toggleMentorAddStudentPermission: (mentorId: string) => void;
  
  // Management actions
  addDepartment: (dept: Omit<Department, 'id' | 'createdAt'>) => void;
  updateDepartment: (id: string, updates: Partial<Department>) => void;
  toggleDepartmentStatus: (id: string) => void;
  
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  addBatch: (batch: Omit<Batch, 'id'>) => void;
  addSection: (section: Omit<Section, 'id'>) => void;
  addSubject: (subject: Omit<Subject, 'id'>) => void;
  
  addMentor: (mentorData: { name: string; loginId: string; email: string; phone: string; departmentId: string; designation: string; maxMentees: number; allowAddStudents?: boolean }) => void;
  updateMentor: (id: string, updates: Partial<Mentor>) => void;
  toggleMentorStatus: (id: string) => void;
  importMentors: (mentorsList: any[]) => { imported: number; errors: string[] };
  deregisterFacultyMentor: (mentorId: string) => Promise<{ success: boolean; message: string }>;
  
  addStudent: (studentData: { usn: string; name: string; email: string; phone: string; departmentId: string; branchId: string; batchId: string; sectionId: string; semester: number; parentName?: string; parentPhone?: string; mentorId?: string; password?: string }) => void;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  toggleStudentStatus: (id: string) => void;
  importStudents: (studentsList: any[]) => { imported: number; errors: string[] };
  importAssignedStudentCredentials: (
    mentorId: string,
    records: {
      name: string;
      usn: string;
      branch?: string;
      semester?: number;
      password?: string;
      phone?: string;
      email?: string;
      section?: string;
    }[]
  ) => Promise<{ imported: number; errors: string[] }>;
  
  // Mentor-Mentee assignment
  assignMentees: (mentorId: string, studentIds: string[]) => void;
  removeMentee: (studentId: string) => void;
  reassignMentee: (studentId: string, newMentorId: string) => void;
  selectStudentMentor: (studentId: string, mentorId: string) => Promise<{ success: boolean; message: string }>;
  
  // Communication System (Public announcements & Private 1-on-1)
  sendCommunicationMessage: (msg: {
    mentorId: string;
    studentId?: string;
    senderId: string;
    senderName: string;
    senderRole: 'FACULTY_MENTOR' | 'STUDENT';
    type: 'PUBLIC' | 'PRIVATE';
    content: string;
  }) => void;
  
  // Attendance & Marks
  recordDailyAttendance: (data: {
    branchId: string;
    batchId: string;
    sectionId: string;
    semester: number;
    subjectId: string;
    date: string;
    branchName?: string;
    batchName?: string;
    sectionName?: string;
    subjectCode?: string;
    subjectName?: string;
    entries: { studentId: string; status: 'PRESENT' | 'ABSENT' | 'LATE' }[];
  }) => void;
  importAttendanceCSV: (records: { usn: string; subjectCode: string; date: string; status: 'PRESENT' | 'ABSENT' | 'LATE'; studentName?: string; subjectName?: string; semester?: number }[]) => { imported: number; errors: string[] };
  
  saveIAMarks: (marks: Omit<IAMarksRecord, 'id' | 'updatedAt' | 'bestOfAverage'>) => void;
  importIAMarksCSV: (records: { usn: string; subjectCode: string; semester: number; ia1: number; ia2: number; ia3: number; assignment: number; studentName?: string; subjectName?: string }[]) => { imported: number; errors: string[] };
  
  saveSemesterMarks: (marks: Omit<SemesterMarksRecord, 'id'>) => void;
  
  // Activities & Verification
  submitExtraActivity: (activity: Omit<ExtraActivity, 'id' | 'status' | 'submittedAt'>) => void;
  verifyExtraActivity: (activityId: string, status: 'Approved' | 'Rejected', remarks: string) => void;
  
  // Mentoring & Action Plans
  createMentoringSession: (session: Omit<MentoringSession, 'id' | 'createdAt'>) => void;
  createActionPlan: (plan: Omit<ActionPlan, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateActionPlanStatus: (id: string, status: ActionPlan['status'], notes?: string) => void;
  
  // Intelligence
  getStudentRiskAnalysis: (studentId: string) => RiskAnalysis;
  getStudentAttendanceSummary: (studentId: string) => { overallPercentage: number; subjects: { subjectId: string; code: string; name: string; total: number; attended: number; percentage: number }[] };
  
  // Notifications & Audits
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetAllDataToDefaults: () => void;

  // Offline & Synchronization Engine
  isOnline: boolean;
  isSimulatedOffline: boolean;
  toggleSimulatedOffline: () => void;
  pendingSyncQueue: PendingSyncItem[];
  pendingSyncCount: number;
  isSynchronizing: boolean;
  lastSyncTime: string | null;
  synchronizePendingRecords: () => Promise<{ success: boolean; syncedCount: number; message: string }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'DIGITAL_MENTOR_MENTEE_STORE_V7_RESET';

// Default initial admin user required for initial system entry and manual configuration
const defaultAdminUser: User = {
  id: 'user-admin-1',
  loginId: 'mainadmin',
  name: 'Main Administrator',
  email: 'admin@college.edu.in',
  role: 'MAIN_ADMIN',
  active: true,
  createdAt: '2026-01-01',
};

interface AppState {
  departments: Department[];
  branches: Branch[];
  academicYears: AcademicYear[];
  batches: Batch[];
  sections: Section[];
  subjects: Subject[];
  users: User[];
  mentors: Mentor[];
  students: Student[];
  attendance: AttendanceEntry[];
  iaMarks: IAMarksRecord[];
  semesterMarks: SemesterMarksRecord[];
  extraActivities: ExtraActivity[];
  mentoringSessions: MentoringSession[];
  actionPlans: ActionPlan[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  communicationMessages: CommunicationMessage[];
}

// Initial college state with standard departments, branches, batches, sections, and subjects for dropdown menus
const emptyInitialState: AppState = {
  departments: STANDARD_COLLEGE_DEPARTMENTS,
  branches: STANDARD_COLLEGE_BRANCHES,
  academicYears: [
    { id: 'ay-2023-2024', year: '2023-2024', isCurrent: false },
    { id: 'ay-2024-2025', year: '2024-2025', isCurrent: false },
    { id: 'ay-2025-2026', year: '2025-2026', isCurrent: true },
  ],
  batches: STANDARD_COLLEGE_BATCHES,
  sections: STANDARD_COLLEGE_SECTIONS,
  subjects: STANDARD_COLLEGE_SUBJECTS,
  users: [defaultAdminUser],
  mentors: [],
  students: [],
  attendance: [],
  iaMarks: [],
  semesterMarks: [],
  extraActivities: [],
  mentoringSessions: [],
  actionPlans: [],
  auditLogs: [],
  notifications: [],
  communicationMessages: [],
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial from local storage or purely manual defaults
  const loadInitial = (): AppState => {
    try {
      // Purge all legacy stores to completely reset the system and delete all entries
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V1');
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V2');
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V3');
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V4');
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V5');
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V6');
      localStorage.removeItem('DIGITAL_MENTOR_USER_SESSION');

      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<AppState> | null;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const parsedUsers = Array.isArray(parsed.users) ? parsed.users : [];
          const hydrated: AppState = {
            ...emptyInitialState,
            departments: Array.isArray(parsed.departments) && parsed.departments.length > 0 ? parsed.departments : STANDARD_COLLEGE_DEPARTMENTS,
            branches: Array.isArray(parsed.branches) && parsed.branches.length > 0 ? parsed.branches : STANDARD_COLLEGE_BRANCHES,
            academicYears: Array.isArray(parsed.academicYears) && parsed.academicYears.length > 0 ? parsed.academicYears : emptyInitialState.academicYears,
            batches: Array.isArray(parsed.batches) && parsed.batches.length > 0 ? parsed.batches : STANDARD_COLLEGE_BATCHES,
            sections: Array.isArray(parsed.sections) && parsed.sections.length > 0 ? parsed.sections : STANDARD_COLLEGE_SECTIONS,
            subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0 ? parsed.subjects : STANDARD_COLLEGE_SUBJECTS,
            users: parsedUsers.some((u: User) => u && u.loginId === 'mainadmin')
              ? parsedUsers
              : [defaultAdminUser, ...parsedUsers],
            mentors: Array.isArray(parsed.mentors) ? parsed.mentors : [],
            students: Array.isArray(parsed.students) ? parsed.students : [],
            attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
            iaMarks: Array.isArray(parsed.iaMarks) ? parsed.iaMarks : [],
            semesterMarks: Array.isArray(parsed.semesterMarks) ? parsed.semesterMarks : [],
            extraActivities: Array.isArray(parsed.extraActivities) ? parsed.extraActivities : [],
            mentoringSessions: Array.isArray(parsed.mentoringSessions) ? parsed.mentoringSessions : [],
            actionPlans: Array.isArray(parsed.actionPlans) ? parsed.actionPlans : [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            communicationMessages: Array.isArray(parsed.communicationMessages) ? parsed.communicationMessages : [],
          };
          return hydrated;
        }
      }
    } catch (e) {
      console.error('Failed to parse stored state:', e);
    }
    return emptyInitialState;
  };

  const [state, setState] = useState<AppState>(loadInitial);
  
  const SESSION_KEY = 'DIGITAL_MENTOR_USER_SESSION';
  const AUTH_TOKEN_KEY = 'DIGITAL_MENTOR_AUTH_TOKEN';
  // Manual Login: Default to null so user logs in manually; persists active session once logged in
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem(SESSION_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!parsed || typeof parsed !== 'object' || typeof parsed.id !== 'string' || typeof parsed.role !== 'string') {
          localStorage.removeItem(SESSION_KEY);
          return null;
        }
        // If stored user was one of the deleted demo mentors, clear session
        if (parsed?.loginId === 'mentor_priya' || parsed?.loginId === 'mentor_anand' || parsed?.loginId === 'mentor_rajesh') {
          localStorage.removeItem(SESSION_KEY);
          return null;
        }
        return parsed;
      }
    } catch {}
    return null;
  });

  const isOnline = true;
  const isSimulatedOffline = false;
  const toggleSimulatedOffline = () => {};
  const pendingSyncQueue: PendingSyncItem[] = [];
  const isSynchronizing = false;
  const lastSyncTime = null;
  const synchronizePendingRecords = async () => ({ success: true, syncedCount: 0, message: '' });

  // Sync state to local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Storage quota exceeded or error:', e);
    }
  }, [state]);



  const addAuditLog = (action: string, module: AuditLog['module'], recordId: string, recordName: string, details: string, deptId?: string) => {
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      userId: currentUser?.id || 'sys',
      userName: currentUser?.name || 'System',
      userRole: currentUser?.role || 'MAIN_ADMIN',
      action,
      module,
      recordId,
      recordName,
      details,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      departmentId: deptId || currentUser?.departmentId,
    };
    setState((prev: any) => ({
      ...prev,
      auditLogs: [newLog, ...prev.auditLogs],
    }));
  };

  const addNotification = (title: string, message: string, type: NotificationItem['type'] = 'INFO', targetRole?: UserRole, targetUserId?: string, deptId?: string) => {
    const notif: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title,
      message,
      type,
      targetRole,
      targetUserId,
      departmentId: deptId || currentUser?.departmentId,
      read: false,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };
    setState((prev: any) => ({
      ...prev,
      notifications: [notif, ...prev.notifications],
    }));
  };

  // Helper to hydrate authenticated user & role profile from backend into local state
  const hydrateAuthenticatedSession = (
    serverUser: User,
    serverMentor?: Mentor,
    serverStudent?: Student
  ) => {
    setState((prev: any) => {
      const hasUser = prev.users.some(
        (u: User) => u.id === serverUser.id || u.loginId.toLowerCase() === serverUser.loginId.toLowerCase()
      );
      const nextUsers = hasUser
        ? prev.users.map((u: User) =>
            u.id === serverUser.id || u.loginId.toLowerCase() === serverUser.loginId.toLowerCase()
              ? { ...u, ...serverUser, passwordHash: u.passwordHash }
              : u
          )
        : [...prev.users, serverUser];

      let nextMentors = prev.mentors;
      if (serverMentor) {
        const hasMentor = prev.mentors.some(
          (m: Mentor) =>
            m.id === serverMentor.id ||
            m.userId === serverMentor.userId ||
            m.loginId.toLowerCase() === serverMentor.loginId.toLowerCase()
        );
        nextMentors = hasMentor
          ? prev.mentors.map((m: Mentor) =>
              m.id === serverMentor.id ||
              m.userId === serverMentor.userId ||
              m.loginId.toLowerCase() === serverMentor.loginId.toLowerCase()
                ? { ...m, ...serverMentor }
                : m
            )
          : [...prev.mentors, serverMentor];
      }

      let nextStudents = prev.students;
      if (serverStudent) {
        const hasStudent = prev.students.some(
          (s: Student) =>
            s.id === serverStudent.id ||
            s.userId === serverStudent.userId ||
            s.usn.toLowerCase() === serverStudent.usn.toLowerCase()
        );
        nextStudents = hasStudent
          ? prev.students.map((s: Student) =>
              s.id === serverStudent.id ||
              s.userId === serverStudent.userId ||
              s.usn.toLowerCase() === serverStudent.usn.toLowerCase()
                ? { ...s, ...serverStudent }
                : s
            )
          : [...prev.students, serverStudent];
      }

      return {
        ...prev,
        users: nextUsers,
        mentors: nextMentors,
        students: nextStudents,
      };
    });
  };

  // Shared server-verified login routine with strict role separation and rate-limit handling
  const performRoleLogin = async (
    loginId: string,
    password: string,
    expectedRole: 'ADMIN' | 'FACULTY_MENTOR' | 'STUDENT'
  ): Promise<{ success: boolean; message: string }> => {
    const cleanLoginId = loginId.trim();
    if (!cleanLoginId || !password) {
      return { success: false, message: 'Login ID / USN and password are required.' };
    }

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: cleanLoginId, password, expectedRole }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.success && data?.user) {
        if (data.token) {
          try {
            localStorage.setItem(AUTH_TOKEN_KEY, data.token);
          } catch {}
        }
        hydrateAuthenticatedSession(data.user, data.mentor, data.student);
        setCurrentUser(data.user);
        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
        } catch {}
        addAuditLog('LOGIN', 'Auth', data.user.id, data.user.name, `Authenticated via server as ${data.user.role}`);
        return { success: true, message: data.message || `Welcome back, ${data.user.name}!` };
      }

      // Always honor server rate-limiting, role mismatch, account deactivation, and invalid password responses
      if (
        response.status === 429 ||
        response.status === 403 ||
        (response.status === 401 && data?.code === 'INVALID_PASSWORD')
      ) {
        addAuditLog('FAILED_LOGIN', 'Auth', 'server-denied', cleanLoginId, `Server rejected ${expectedRole} login (${data?.code || response.status})`);
        return {
          success: false,
          message: data?.error || 'Invalid login credentials. Please verify your Login ID and password.',
        };
      }

      // If account exists only in local browser storage with a cryptographic hash, verify strictly via PBKDF2/SHA-256
      if (response.status === 401 && data?.code === 'ACCOUNT_NOT_FOUND') {
        const localUser = state.users.find((u: User) => {
          const matchesId = u.loginId.toLowerCase() === cleanLoginId.toLowerCase();
          if (!matchesId) return false;
          if (expectedRole === 'ADMIN') return u.role === 'MAIN_ADMIN' || u.role === 'DEPT_ADMIN';
          return u.role === expectedRole;
        });

        if (localUser && localUser.active && localUser.passwordHash) {
          const isValidHash = await verifyPassword(password, localUser.passwordHash);
          if (isValidHash) {
            setCurrentUser(localUser);
            try {
              localStorage.setItem(SESSION_KEY, JSON.stringify(localUser));
            } catch {}
            addAuditLog('LOGIN', 'Auth', localUser.id, localUser.name, `Logged in as ${localUser.role}`);
            return { success: true, message: `Welcome back, ${localUser.name}!` };
          }
        }
      }

      addAuditLog('FAILED_LOGIN', 'Auth', 'none', cleanLoginId, `Failed ${expectedRole} login attempt`);
      return {
        success: false,
        message: data?.error || 'Invalid login credentials. Please verify your Login ID / USN and password.',
      };
    } catch {
      // Strict offline fallback: only allow locally hashed accounts with valid hash verification (no bypasses)
      const localUser = state.users.find((u: User) => {
        const matchesId = u.loginId.toLowerCase() === cleanLoginId.toLowerCase();
        if (!matchesId) return false;
        if (expectedRole === 'ADMIN') return u.role === 'MAIN_ADMIN' || u.role === 'DEPT_ADMIN';
        return u.role === expectedRole;
      });

      if (localUser && localUser.active && localUser.passwordHash) {
        const isValidHash = await verifyPassword(password, localUser.passwordHash);
        if (isValidHash) {
          setCurrentUser(localUser);
          try {
            localStorage.setItem(SESSION_KEY, JSON.stringify(localUser));
          } catch {}
          addAuditLog('LOGIN', 'Auth', localUser.id, localUser.name, `Authenticated offline as ${localUser.role}`);
          return { success: true, message: `Welcome back, ${localUser.name}!` };
        }
      }

      return {
        success: false,
        message: 'Unable to authenticate with the server. Please check your credentials and try again.',
      };
    }
  };

  // 1. AUTHENTICATION & RBAC (Strict Server-Side Verification)
  const loginAdmin = async (loginId: string, password: string): Promise<{ success: boolean; message: string }> => {
    return performRoleLogin(loginId, password, 'ADMIN');
  };

  const loginMentor = async (loginId: string, password: string): Promise<{ success: boolean; message: string }> => {
    return performRoleLogin(loginId, password, 'FACULTY_MENTOR');
  };

  const loginStudent = async (usn: string, password: string): Promise<{ success: boolean; message: string }> => {
    return performRoleLogin(usn.trim().toUpperCase(), password, 'STUDENT');
  };

  const registerMentor = async (data: {
    name: string;
    loginId: string;
    password: string;
    passkey: string;
    email: string;
    phone?: string;
    departmentId: string;
    designation?: string;
  }): Promise<{ success: boolean; message: string }> => {
    // Enforce strict role separation: authenticated students cannot access faculty registration
    if (currentUser?.role === 'STUDENT') {
      return {
        success: false,
        message: 'Access denied. Student accounts are not permitted to register as faculty mentors.',
      };
    }

    const cleanLoginId = data.loginId.trim();
    const cleanPasskey = (data.passkey || '').trim();
    if (!cleanPasskey) {
      return {
        success: false,
        message: 'Institutional Faculty Passkey is required to register as a faculty mentor.',
      };
    }
    if (!cleanLoginId || !data.password || !data.name.trim()) {
      return { success: false, message: 'Full Name, Login ID, and Password are required.' };
    }
    if (data.password.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters long for security.' };
    }

    const today = new Date().toISOString().split('T')[0];
    const deptInput = data.departmentId?.trim() || 'General Engineering';
    let targetDept = state.departments.find(
      (d: Department) => d.id === deptInput || d.name.toLowerCase() === deptInput.toLowerCase() || d.code.toLowerCase() === deptInput.toLowerCase()
    );

    const updatedDepartments = [...state.departments];
    if (!targetDept) {
      const stdDept = STANDARD_COLLEGE_DEPARTMENTS.find(
        (d) => d.id === deptInput || d.code.toLowerCase() === deptInput.toLowerCase() || d.name.toLowerCase() === deptInput.toLowerCase()
      );
      if (stdDept) {
        targetDept = { ...stdDept, active: true, createdAt: today };
      } else {
        const generatedCode = deptInput.length <= 5 ? deptInput.toUpperCase() : deptInput.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 5) || 'GEN';
        targetDept = {
          id: deptInput.startsWith('dept-') ? deptInput : `dept-${Date.now().toString().slice(-4)}`,
          name: deptInput,
          code: generatedCode,
          active: true,
          createdAt: today,
        };
      }
      updatedDepartments.push(targetDept);
    }

    // Server-side authoritative verification of the confidential Institutional Faculty Passkey
    // Fail-closed: never validate passkeys in frontend code and never create accounts if server rejects
    try {
      const existingToken = (() => {
        try {
          return localStorage.getItem(AUTH_TOKEN_KEY) || '';
        } catch {
          return '';
        }
      })();

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (existingToken) {
        headers['Authorization'] = `Bearer ${existingToken}`;
      }

      const response = await fetch('/api/auth/register-mentor', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: data.name.trim(),
          loginId: cleanLoginId,
          password: data.password,
          passkey: cleanPasskey,
          email: data.email?.trim() || '',
          phone: data.phone?.trim() || '',
          departmentId: targetDept.id,
          designation: data.designation?.trim() || 'Assistant Professor',
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result?.success || !result?.user || !result?.mentor) {
        addAuditLog(
          'FAILED_REGISTRATION',
          'Auth',
          'register-mentor',
          cleanLoginId,
          `Server rejected faculty mentor registration (${result?.code || response.status})`
        );
        return {
          success: false,
          message:
            result?.error ||
            'Invalid Institutional Faculty Passkey. Only authorized faculty members can register. Please contact your institution administrator.',
        };
      }

      // Mirror verified server account in local state (never storing the passkey)
      const localPasswordHash = await hashPassword(data.password);
      const syncedUser: User = {
        ...result.user,
        branchId: result.user.branchId || 'br-gen',
        passwordHash: localPasswordHash,
      };
      const syncedMentor: Mentor = {
        ...result.mentor,
        maxMentees: 10,
      };

      setState((prev: any) => ({
        ...prev,
        departments: updatedDepartments,
        users: [
          ...prev.users.filter(
            (u: User) => u.id !== syncedUser.id && u.loginId.toLowerCase() !== syncedUser.loginId.toLowerCase()
          ),
          syncedUser,
        ],
        mentors: [
          ...prev.mentors.filter(
            (m: Mentor) => m.id !== syncedMentor.id && m.loginId.toLowerCase() !== syncedMentor.loginId.toLowerCase()
          ),
          syncedMentor,
        ],
      }));

      addAuditLog('REGISTER', 'Mentors', syncedMentor.id, syncedMentor.name, `Authorized faculty mentor registered: ${syncedMentor.name} (${cleanLoginId})`);
      addNotification('New Faculty Mentor Registered', `Mentor account created for ${syncedMentor.name}.`, 'SUCCESS', 'MAIN_ADMIN');

      return {
        success: true,
        message:
          result.message ||
          `Faculty Mentor account for "${syncedMentor.name}" registered successfully! You can now sign in.`,
      };
    } catch {
      return {
        success: false,
        message: 'Unable to verify Institutional Faculty Passkey with the authentication server. Please try again later.',
      };
    }
  };

  // Student self-registration is strictly disabled; accounts are provisioned exclusively by authorized Faculty Mentors
  const registerStudent = async (
    _data?: Parameters<AppContextType['registerStudent']>[0]
  ): Promise<{ success: boolean; message: string }> => {
    return {
      success: false,
      message: 'Student self-registration is disabled. Student accounts must be created and authorized exclusively by a registered Faculty Mentor.',
    };
  };

  const logout = () => {
    if (currentUser) {
      addAuditLog('LOGOUT', 'Auth', currentUser.id, currentUser.name, 'User signed out');
    }
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {}
    setCurrentUser(null);
  };

  const switchUserRole = (userId: string) => {
    if (currentUser?.role !== 'MAIN_ADMIN') return;
    const found = state.users.find((u: User) => u.id === userId);
    if (found) {
      setCurrentUser(found);
      addAuditLog('SWITCH_ROLE', 'Auth', found.id, found.name, `Switched view to ${found.role}`);
    }
  };

  // Account Management for Main Admin (Requirement 1, 2)
  const createAccount = async (data: {
    loginId: string;
    password: string;
    name: string;
    role: UserRole;
    email: string;
    phone?: string;
    departmentId: string;
    branchId?: string;
    designation?: string;
    batchId?: string;
    sectionId?: string;
    semester?: number;
    mentorId?: string;
    allowAddStudents?: boolean;
  }): Promise<{ success: boolean; message: string }> => {
    if (currentUser?.role !== 'MAIN_ADMIN') {
      addAuditLog('UNAUTHORIZED_ATTEMPT', 'Auth', 'sec-fail', 'Account Creation', 'Blocked non-admin attempt to create account');
      return { success: false, message: 'Unauthorized: Only Main Administrator can provision accounts.' };
    }

    const cleanLoginId = data.loginId.trim();
    if (!cleanLoginId) {
      return { success: false, message: 'Username / USN is required.' };
    }

    if (state.users.some((u: User) => u.loginId.toLowerCase() === cleanLoginId.toLowerCase())) {
      return { success: false, message: `An account with username/USN "${cleanLoginId}" already exists.` };
    }

    if (!data.password || data.password.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters long for security compliance.' };
    }

    const hashedPassword = await hashPassword(data.password);
    const userId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const today = new Date().toISOString().split('T')[0];

    const newUser: User = {
      id: userId,
      loginId: cleanLoginId,
      name: data.name.trim(),
      email: data.email.trim(),
      phone: data.phone || '+91 90000 00000',
      role: data.role,
      departmentId: data.departmentId,
      branchId: data.branchId || 'br-ise',
      active: true,
      createdAt: today,
      passwordHash: hashedPassword,
    };

    if (data.role === 'FACULTY_MENTOR') {
      const mentorId = `mentor-${Date.now().toString().slice(-5)}`;
      const newMentor: Mentor = {
        id: mentorId,
        userId: userId,
        name: data.name.trim(),
        loginId: cleanLoginId,
        email: data.email.trim(),
        phone: data.phone || '+91 90000 00000',
        departmentId: data.departmentId,
        designation: data.designation || 'Assistant Professor',
        maxMentees: 25,
        active: true,
        assignedClasses: [],
        allowAddStudents: Boolean(data.allowAddStudents),
      };

      setState((prev: any) => ({
        ...prev,
        users: [...prev.users, newUser],
        mentors: [...prev.mentors, newMentor],
      }));

      addAuditLog('CREATE_ACCOUNT', 'Mentors', mentorId, newMentor.name, `Main Admin created Mentor account for ${newMentor.name} (${cleanLoginId})`);
      addNotification('New Mentor Account Provisioned', `Account created for ${newMentor.name} in department.`, 'SUCCESS', 'MAIN_ADMIN');
      return { success: true, message: `Mentor account for "${data.name}" successfully provisioned.` };
    } else if (data.role === 'STUDENT') {
      const studentId = `stud-${Date.now().toString().slice(-5)}`;
      const newStudent: Student = {
        id: studentId,
        userId: userId,
        usn: cleanLoginId.toUpperCase(),
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone || '+91 90000 00000',
        departmentId: data.departmentId,
        branchId: data.branchId || 'br-ise',
        batchId: data.batchId || 'batch-2327',
        sectionId: data.sectionId || 'sec-ise-a',
        semester: Number(data.semester) || 1,
        mentorId: data.mentorId || undefined,
        active: true,
        admissionDate: today,
      };

      setState((prev: any) => ({
        ...prev,
        users: [...prev.users, newUser],
        students: [...prev.students, newStudent],
      }));

      addAuditLog('CREATE_ACCOUNT', 'Students', studentId, `${newStudent.usn} - ${newStudent.name}`, `Main Admin created Student account for ${newStudent.name}`);
      addNotification('New Student Account Provisioned', `Student account created for ${newStudent.name} (${newStudent.usn}).`, 'SUCCESS', 'MAIN_ADMIN');
      return { success: true, message: `Student account for "${data.name}" (${cleanLoginId.toUpperCase()}) successfully created.` };
    } else {
      setState((prev: any) => ({
        ...prev,
        users: [...prev.users, newUser],
      }));
      addAuditLog('CREATE_ACCOUNT', 'Auth', userId, newUser.name, `Created ${data.role} account`);
      return { success: true, message: `Account created successfully.` };
    }
  };

  const resetUserPassword = async (userId: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
    if (currentUser?.role !== 'MAIN_ADMIN') {
      return { success: false, message: 'Unauthorized: Only Main Administrator can reset user credentials.' };
    }
    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters long.' };
    }

    const user = state.users.find((u: User) => u.id === userId);
    if (!user) {
      return { success: false, message: 'User account not found.' };
    }

    const hashedPassword = await hashPassword(newPassword);

    setState((prev: any) => ({
      ...prev,
      users: prev.users.map((u: User) => (u.id === userId ? { ...u, passwordHash: hashedPassword } : u)),
    }));

    addAuditLog('PASSWORD_RESET', 'Auth', userId, user.name, `Administrator securely reset password for user ${user.loginId}`);
    addNotification('Password Reset Successful', `Password for user ${user.name} (${user.loginId}) was updated.`, 'INFO', 'MAIN_ADMIN');
    return { success: true, message: `Password for ${user.name} (${user.loginId}) has been successfully updated.` };
  };

  const toggleUserActive = (userId: string) => {
    if (currentUser?.role !== 'MAIN_ADMIN') return;
    const target = state.users.find((u: User) => u.id === userId);
    if (!target) return;
    const nextActive = !target.active;

    setState((prev: any) => ({
      ...prev,
      users: prev.users.map((u: User) => (u.id === userId ? { ...u, active: nextActive } : u)),
      mentors: prev.mentors.map((m: Mentor) => (m.userId === userId ? { ...m, active: nextActive } : m)),
      students: prev.students.map((s: Student) => (s.userId === userId ? { ...s, active: nextActive } : s)),
    }));

    addAuditLog('TOGGLE_USER_STATUS', 'Auth', userId, target.name, `Set account status to ${nextActive ? 'ACTIVE' : 'DEACTIVATED'}`);
  };

  const toggleMentorAddStudentPermission = (mentorId: string) => {
    if (currentUser?.role !== 'MAIN_ADMIN') return;
    const target = state.mentors.find((m: Mentor) => m.id === mentorId);
    if (!target) return;
    const nextPerm = !target.allowAddStudents;

    setState((prev: any) => ({
      ...prev,
      mentors: prev.mentors.map((m: Mentor) => (m.id === mentorId ? { ...m, allowAddStudents: nextPerm } : m)),
    }));

    addAuditLog('PERMISSION_UPDATE', 'Mentors', mentorId, target.name, `${nextPerm ? 'Granted' : 'Revoked'} authorization to add new students`);
    addNotification(
      nextPerm ? 'Add Student Permission Granted' : 'Add Student Permission Revoked',
      `Administrator ${nextPerm ? 'granted' : 'revoked'} student creation authorization for ${target.name}.`,
      'INFO',
      'FACULTY_MENTOR',
      target.userId
    );
  };

  // 2. DEPARTMENT MANAGEMENT (Section 6 & 7)
  const addDepartment = (dept: Omit<Department, 'id' | 'createdAt'>) => {
    const newDept: Department = {
      ...dept,
      id: `dept-${dept.code.toLowerCase()}-${Date.now().toString().slice(-4)}`,
      createdAt: new Date().toISOString().split('T')[0],
    };

    setState((prev: any) => ({
      ...prev,
      departments: [...prev.departments, newDept],
    }));

    addAuditLog('CREATE', 'Departments', newDept.id, newDept.name, `Created department ${newDept.name} (${newDept.code})`);
  };

  const updateDepartment = (id: string, updates: Partial<Department>) => {
    setState((prev: any) => ({
      ...prev,
      departments: prev.departments.map((d: Department) => (d.id === id ? { ...d, ...updates } : d)),
    }));
    addAuditLog('UPDATE', 'Departments', id, updates.name || id, `Updated department details`);
  };

  const toggleDepartmentStatus = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      departments: prev.departments.map((d: Department) =>
        d.id === id ? { ...d, active: !d.active } : d
      ),
    }));
    addAuditLog('UPDATE', 'Departments', id, id, 'Toggled department active status');
  };

  // 3. ACADEMIC HIERARCHY
  const addBranch = (branch: Omit<Branch, 'id'>) => {
    const newBranch: Branch = { ...branch, id: `br-${Date.now().toString().slice(-5)}` };
    setState((prev: any) => ({ ...prev, branches: [...prev.branches, newBranch] }));
    addAuditLog('CREATE', 'Departments', newBranch.id, newBranch.name, `Added branch ${newBranch.name}`);
  };

  const addBatch = (batch: Omit<Batch, 'id'>) => {
    const newBatch: Batch = { ...batch, id: `batch-${Date.now().toString().slice(-5)}` };
    setState((prev: any) => ({ ...prev, batches: [...prev.batches, newBatch] }));
    addAuditLog('CREATE', 'Departments', newBatch.id, newBatch.name, `Added academic batch ${newBatch.name}`);
  };

  const addSection = (section: Omit<Section, 'id'>) => {
    const newSec: Section = { ...section, id: `sec-${Date.now().toString().slice(-5)}` };
    setState((prev: any) => ({ ...prev, sections: [...prev.sections, newSec] }));
    addAuditLog('CREATE', 'Departments', newSec.id, `Section ${newSec.name}`, `Added section ${newSec.name}`);
  };

  const addSubject = (subject: Omit<Subject, 'id'>) => {
    const newSub: Subject = { ...subject, id: `sub-${Date.now().toString().slice(-5)}` };
    setState((prev: any) => ({ ...prev, subjects: [...prev.subjects, newSub] }));
    addAuditLog('CREATE', 'Departments', newSub.id, newSub.name, `Added subject ${newSub.code} - ${newSub.name}`);
  };

  // 4. MENTOR MANAGEMENT (Section 8)
  const addMentor = (data: { name: string; loginId: string; email: string; phone: string; departmentId: string; designation: string; maxMentees: number; allowAddStudents?: boolean }) => {
    const userId = `user-mentor-${Date.now().toString().slice(-5)}`;
    const mentorId = `mentor-${Date.now().toString().slice(-5)}`;

    const newUser: User = {
      id: userId,
      loginId: data.loginId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      role: 'FACULTY_MENTOR',
      departmentId: data.departmentId,
      active: true,
      createdAt: new Date().toISOString().split('T')[0],
    };

    const newMentor: Mentor = {
      id: mentorId,
      userId,
      name: data.name,
      loginId: data.loginId,
      email: data.email,
      phone: data.phone,
      departmentId: data.departmentId,
      designation: data.designation,
      maxMentees: data.maxMentees || 10,
      active: true,
      allowAddStudents: data.allowAddStudents ?? true,
      assignedClasses: [],
    };

    setState((prev: any) => ({
      ...prev,
      users: [...prev.users, newUser],
      mentors: [...prev.mentors, newMentor],
    }));

    addAuditLog('CREATE', 'Mentors', mentorId, data.name, `Added mentor ${data.name} to department`, data.departmentId);
  };

  const updateMentor = (id: string, updates: Partial<Mentor>) => {
    setState((prev: any) => ({
      ...prev,
      mentors: prev.mentors.map((m: Mentor) => (m.id === id ? { ...m, ...updates } : m)),
      users: prev.users.map((u: User) => {
        const m = prev.mentors.find((men: Mentor) => men.id === id);
        if (m && u.id === m.userId) {
          return {
            ...u,
            name: updates.name || u.name,
            email: updates.email || u.email,
            phone: updates.phone || u.phone,
          };
        }
        return u;
      }),
    }));
    addAuditLog('UPDATE', 'Mentors', id, updates.name || id, `Updated mentor information`);
  };

  const toggleMentorStatus = (id: string) => {
    setState((prev: any) => {
      const mentor = prev.mentors.find((m: Mentor) => m.id === id);
      const nextActive = mentor ? !mentor.active : true;
      return {
        ...prev,
        mentors: prev.mentors.map((m: Mentor) => (m.id === id ? { ...m, active: nextActive } : m)),
        users: prev.users.map((u: User) => (mentor && u.id === mentor.userId ? { ...u, active: nextActive } : u)),
      };
    });
    addAuditLog('UPDATE', 'Mentors', id, id, `Toggled mentor active status`);
  };

  const deregisterFacultyMentor = async (mentorId: string): Promise<{ success: boolean; message: string }> => {
    if (!currentUser || (currentUser.role !== 'FACULTY_MENTOR' && currentUser.role !== 'MAIN_ADMIN')) {
      return { success: false, message: 'Unauthorized: Only an authorized faculty mentor or administrator can deregister a faculty account.' };
    }

    const targetMentor = state.mentors.find((m: Mentor) => m.id === mentorId);
    if (!targetMentor) {
      return { success: false, message: 'Faculty mentor record not found.' };
    }

    if (currentUser.role === 'FACULTY_MENTOR' && targetMentor.userId !== currentUser.id) {
      return { success: false, message: 'Forbidden: You can only deregister your own faculty mentor account.' };
    }

    const mentorName = targetMentor.name;
    const mentorUserId = targetMentor.userId;
    const mentorLoginId = targetMentor.loginId;

    // 1. Unassign all mentees under this mentor
    // 2. Remove mentor from mentors list
    // 3. Remove user account from users list
    // 4. Remove mentoring sessions and action plans created by this mentor
    setState((prev: any) => ({
      ...prev,
      mentors: prev.mentors.filter((m: Mentor) => m.id !== mentorId),
      users: prev.users.filter(
        (u: User) =>
          u.id !== mentorUserId &&
          u.loginId.toLowerCase() !== mentorLoginId.toLowerCase()
      ),
      students: prev.students.map((s: Student) => {
        if (
          s.mentorId === mentorId ||
          s.mentorId === mentorUserId ||
          (mentorLoginId && s.mentorId?.toLowerCase() === mentorLoginId.toLowerCase())
        ) {
          return { ...s, mentorId: '' };
        }
        return s;
      }),
      mentoringSessions: prev.mentoringSessions.filter((ms: MentoringSession) => ms.mentorId !== mentorId),
      actionPlans: prev.actionPlans.filter((ap: ActionPlan) => ap.mentorId !== mentorId),
    }));

    addAuditLog(
      'DELETE',
      'Mentors',
      mentorId,
      mentorName,
      `Faculty mentor ${mentorName} voluntarily deregistered and deleted their account and mentor profile`
    );

    addNotification(
      'Faculty Mentor Deregistered',
      `Faculty member ${mentorName} has voluntarily deregistered. Their assigned students are now available for re-assignment.`,
      'INFO',
      'MAIN_ADMIN'
    );

    // Call authenticated backend API to delete server-side records
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      await fetch('/api/auth/deregister-mentor', {
        method: 'POST',
        headers,
        body: JSON.stringify({ mentorId, userId: mentorUserId }),
      }).catch(() => {});
    } catch {}

    // Log the faculty user out
    logout();

    return {
      success: true,
      message: `Your faculty mentor account and all associated data have been permanently deleted and deregistered.`,
    };
  };

  const importMentors = (mentorsList: any[]) => {
    let imported = 0;
    const errors: string[] = [];

    const newUsers: User[] = [];
    const newMentors: Mentor[] = [];

    mentorsList.forEach((item, index) => {
      if (!item.name || !item.loginId || !item.email) {
        errors.push(`Row ${index + 1}: Name, Login ID and Email are mandatory.`);
        return;
      }

      // Duplicate check
      const exists = state.mentors.some((m: Mentor) => m.loginId.toLowerCase() === item.loginId.trim().toLowerCase());
      if (exists) {
        errors.push(`Row ${index + 1}: Mentor with Login ID ${item.loginId} already exists.`);
        return;
      }

      const uid = `user-mentor-imp-${Date.now()}-${index}`;
      const mid = `mentor-imp-${Date.now()}-${index}`;

      newUsers.push({
        id: uid,
        loginId: item.loginId.trim(),
        name: item.name.trim(),
        email: item.email.trim(),
        phone: item.phone || '+91 98450 00000',
        role: 'FACULTY_MENTOR',
        departmentId: item.departmentId || currentUser?.departmentId || 'dept-ise',
        active: true,
        createdAt: new Date().toISOString().split('T')[0],
      });

      newMentors.push({
        id: mid,
        userId: uid,
        name: item.name.trim(),
        loginId: item.loginId.trim(),
        email: item.email.trim(),
        phone: item.phone || '+91 98450 00000',
        departmentId: item.departmentId || currentUser?.departmentId || 'dept-ise',
        designation: item.designation || 'Assistant Professor',
        maxMentees: Number(item.maxMentees) || 20,
        active: true,
        assignedClasses: [],
      });

      imported++;
    });

    if (imported > 0) {
      setState((prev: any) => ({
        ...prev,
        users: [...prev.users, ...newUsers],
        mentors: [...prev.mentors, ...newMentors],
      }));
      addAuditLog('IMPORT_EXCEL', 'Mentors', `bulk-${imported}`, `Imported ${imported} mentors`, `Bulk import via CSV/Excel template`);
    }

    return { imported, errors };
  };

  // 5. STUDENT MANAGEMENT (Section 9) - Strictly Faculty Mentor & Admin Only
  const addStudent = (data: { usn: string; name: string; email: string; phone: string; departmentId: string; branchId: string; batchId: string; sectionId: string; semester: number; parentName?: string; parentPhone?: string; mentorId?: string; password?: string }) => {
    if (!currentUser || currentUser.role === 'STUDENT') {
      return;
    }

    // 10 students limit enforcement per mentor
    if (data.mentorId) {
      const assignedCount = state.students.filter(
        (s: Student) =>
          s.mentorId === data.mentorId ||
          (state.mentors.find((m: Mentor) => m.id === data.mentorId)?.userId === s.mentorId) ||
          (state.mentors.find((m: Mentor) => m.id === data.mentorId)?.loginId.toLowerCase() === s.mentorId?.toLowerCase())
      ).length;
      if (assignedCount >= 10) {
        return;
      }
    }

    const cleanUsn = data.usn.trim().toUpperCase();
    const initialPassword = (data.password || '').trim() || `${cleanUsn.toLowerCase()}@123`;
    const userId = `user-stud-${Date.now().toString().slice(-5)}`;
    const studentId = `stud-${Date.now().toString().slice(-5)}`;

    const newUser: User = {
      id: userId,
      loginId: cleanUsn,
      name: data.name,
      email: data.email,
      phone: data.phone,
      role: 'STUDENT',
      departmentId: data.departmentId,
      branchId: data.branchId,
      active: true,
      createdAt: new Date().toISOString().split('T')[0],
    };

    const newStudent: Student = {
      id: studentId,
      userId,
      usn: cleanUsn,
      name: data.name,
      email: data.email,
      phone: data.phone,
      departmentId: data.departmentId,
      branchId: data.branchId,
      batchId: data.batchId,
      sectionId: data.sectionId,
      semester: data.semester || 1,
      mentorId: data.mentorId,
      active: true,
      parentName: data.parentName,
      parentPhone: data.parentPhone,
      admissionDate: new Date().toISOString().split('T')[0],
    };

    setState((prev: any) => ({
      ...prev,
      users: [...prev.users, newUser],
      students: [...prev.students, newStudent],
    }));

    // Hash password locally for strict verification & sync to backend auth store
   hashPassword(initialPassword).then((hashed: string) => {
      setState((prev: any) => ({
        ...prev,
        users: prev.users.map((u: User) => (u.id === userId ? { ...u, passwordHash: hashed } : u)),
      }));
    }).catch(() => {});

    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
      if (token) {
        fetch('/api/students', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...data, usn: cleanUsn, password: initialPassword }),
        }).catch(() => {});
      }
    } catch {}

    addAuditLog('CREATE', 'Students', studentId, `${cleanUsn} - ${data.name}`, `Added new student record`, data.departmentId);
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    setState((prev: any) => ({
      ...prev,
      students: prev.students.map((s: Student) => (s.id === id ? { ...s, ...updates } : s)),
      users: prev.users.map((u: User) => {
        const stud = prev.students.find((s: Student) => s.id === id);
        if (stud && u.id === stud.userId) {
          return {
            ...u,
            name: updates.name || u.name,
            email: updates.email || u.email,
            phone: updates.phone || u.phone,
          };
        }
        return u;
      }),
    }));
    addAuditLog('UPDATE', 'Students', id, updates.name || id, `Updated student profile information`);
  };

  const toggleStudentStatus = (id: string) => {
    setState((prev: any) => {
      const student = prev.students.find((s: Student) => s.id === id);
      const nextActive = student ? !student.active : true;
      return {
        ...prev,
        students: prev.students.map((s: Student) => (s.id === id ? { ...s, active: nextActive } : s)),
        users: prev.users.map((u: User) => (student && u.id === student.userId ? { ...u, active: nextActive } : u)),
      };
    });
    addAuditLog('UPDATE', 'Students', id, id, `Toggled student active status`);
  };

  const importStudents = (studentsList: any[]) => {
    let imported = 0;
    const errors: string[] = [];
    const newUsers: User[] = [];
    const newStudents: Student[] = [];

    studentsList.forEach((item, index) => {
      const usn = (item.usn || item.USN || '').trim().toUpperCase();
      const name = (item.name || item.Name || '').trim();
      const email = (item.email || item.Email || '').trim();

      if (!usn || !name) {
        errors.push(`Row ${index + 1}: USN and Name are mandatory.`);
        return;
      }

      // Check uniqueness of USN
      const duplicateInDb = state.students.some((s: Student) => s.usn === usn);
      const duplicateInList = newStudents.some((s) => s.usn === usn);
      if (duplicateInDb || duplicateInList) {
        errors.push(`Row ${index + 1}: USN "${usn}" already exists.`);
        return;
      }

      const uid = `user-stud-imp-${Date.now()}-${index}`;
      const sid = `stud-imp-${Date.now()}-${index}`;

      newUsers.push({
        id: uid,
        loginId: usn,
        name,
        email: email || `${usn.toLowerCase()}@college.edu.in`,
        phone: item.phone || '+91 81050 00000',
        role: 'STUDENT',
        departmentId: item.departmentId || currentUser?.departmentId || 'dept-ise',
        branchId: item.branchId || 'br-ise',
        active: true,
        createdAt: new Date().toISOString().split('T')[0],
      });

      newStudents.push({
        id: sid,
        userId: uid,
        usn,
        name,
        email: email || `${usn.toLowerCase()}@college.edu.in`,
        phone: item.phone || '+91 81050 00000',
        departmentId: item.departmentId || currentUser?.departmentId || 'dept-ise',
        branchId: item.branchId || 'br-ise',
        batchId: item.batchId || 'batch-2327',
        sectionId: item.sectionId || 'sec-ise-a',
        semester: Number(item.semester) || 4,
        mentorId: item.mentorId || undefined,
        active: true,
        parentName: item.parentName,
        parentPhone: item.parentPhone,
        admissionDate: new Date().toISOString().split('T')[0],
      });

      imported++;
    });

    if (imported > 0) {
      setState((prev: any) => ({
        ...prev,
        users: [...prev.users, ...newUsers],
        students: [...prev.students, ...newStudents],
      }));
      addAuditLog('IMPORT_EXCEL', 'Students', `bulk-${imported}`, `Imported ${imported} students`, `Imported valid records via CSV/Excel`);
    }

    return { imported, errors };
  };

  // 6. MENTOR-MENTEE ASSIGNMENT (Section 11) - Enforcing 10 Students Limit per Mentor
  const assignMentees = (mentorId: string, studentIds: string[]) => {
    const mentor = state.mentors.find((m: Mentor) => m.id === mentorId);
    if (!mentor) return;

    const currentCount = state.students.filter(
      (s: Student) => s.mentorId === mentor.id || s.mentorId === mentor.userId || (mentor.loginId && s.mentorId?.toLowerCase() === mentor.loginId.toLowerCase())
    ).length;

    const newStudentsToAssign = studentIds.filter((sid) => {
      const stud = state.students.find((s: Student) => s.id === sid);
      return stud && stud.mentorId !== mentor.id && stud.mentorId !== mentor.userId;
    });

    if (currentCount + newStudentsToAssign.length > 10) {
      addNotification(
        'Mentor Capacity Limit Reached',
        `Faculty Mentor "${mentor.name}" currently has ${currentCount} students. A mentor can have a maximum limit of 10 students only.`,
        'WARNING',
        currentUser?.role,
        currentUser?.id,
        mentor.departmentId
      );
      return;
    }

    setState((prev: any) => ({
      ...prev,
      students: prev.students.map((s: Student) =>
        studentIds.includes(s.id) ? { ...s, mentorId } : s
      ),
    }));

    addAuditLog('ASSIGN_MENTOR', 'Mentors', mentorId, mentor.name, `Assigned ${studentIds.length} students to ${mentor.name}`);
    addNotification(
      'Mentees Assigned',
      `${studentIds.length} students were assigned to mentor ${mentor.name}.`,
      'INFO',
      'FACULTY_MENTOR',
      mentor.userId,
      mentor.departmentId
    );
  };

  const removeMentee = (studentId: string) => {
    const student = state.students.find((s: Student) => s.id === studentId);
    if (!student) return;

    setState((prev: any) => ({
      ...prev,
      students: prev.students.map((s: Student) => (s.id === studentId ? { ...s, mentorId: undefined } : s)),
    }));

    addAuditLog('UNASSIGN_MENTOR', 'Mentors', studentId, student.name, `Unassigned mentor from student ${student.usn}`);
  };

  const reassignMentee = (studentId: string, newMentorId: string) => {
    const student = state.students.find((s: Student) => s.id === studentId);
    const newMentor = state.mentors.find((m: Mentor) => m.id === newMentorId);
    if (!student || !newMentor) return;

    const currentCount = state.students.filter(
      (s: Student) => (s.mentorId === newMentor.id || s.mentorId === newMentor.userId || (newMentor.loginId && s.mentorId?.toLowerCase() === newMentor.loginId.toLowerCase())) && s.id !== student.id
    ).length;

    if (currentCount >= 10) {
      addNotification(
        'Mentor Capacity Limit Reached',
        `Faculty Mentor "${newMentor.name}" already has ${currentCount}/10 students and cannot accept more reassignments.`,
        'WARNING',
        currentUser?.role,
        currentUser?.id,
        newMentor.departmentId
      );
      return;
    }

    setState((prev: any) => ({
      ...prev,
      students: prev.students.map((s: Student) => (s.id === studentId ? { ...s, mentorId: newMentorId } : s)),
    }));

    addAuditLog('REASSIGN_MENTOR', 'Mentors', studentId, student.name, `Reassigned ${student.usn} to mentor ${newMentor.name}`);
  };

  const selectStudentMentor = async (studentId: string, mentorId: string): Promise<{ success: boolean; message: string }> => {
    const student = state.students.find(
      (s: Student) => s.id === studentId || s.userId === studentId || s.usn.toLowerCase() === studentId.toLowerCase()
    );
    if (!student) {
      return { success: false, message: 'Student profile record not found.' };
    }

    if (!mentorId) {
      // Unassign mentor
      setState((prev: any) => ({
        ...prev,
        students: prev.students.map((s: Student) => (s.id === student.id ? { ...s, mentorId: '' } : s)),
      }));
      addAuditLog('UNASSIGN_MENTOR', 'Students', student.id, `${student.usn} - ${student.name}`, 'Faculty mentor unassigned');
      return { success: true, message: 'Faculty mentor removed successfully.' };
    }

    const targetMentor = state.mentors.find((m: Mentor) => m.id === mentorId);
    if (!targetMentor) {
      return { success: false, message: 'Selected faculty mentor not found or inactive.' };
    }

    // Check maximum 10 students limit under this mentor
    const currentCount = state.students.filter(
      (s: Student) =>
        (s.mentorId === targetMentor.id ||
          s.mentorId === targetMentor.userId ||
          (targetMentor.loginId && s.mentorId?.toLowerCase() === targetMentor.loginId.toLowerCase())) &&
        s.id !== student.id
    ).length;

    if (currentCount >= 10) {
      return {
        success: false,
        message: `Faculty mentor "${targetMentor.name}" has reached the maximum capacity of 10 students (${currentCount}/10). Please choose another mentor.`,
      };
    }

    setState((prev: any) => ({
      ...prev,
      students: prev.students.map((s: Student) => (s.id === student.id ? { ...s, mentorId: targetMentor.id } : s)),
    }));

    addAuditLog(
      'ASSIGN_MENTOR',
      'Students',
      student.id,
      `${student.usn} - ${student.name}`,
      `Selected faculty mentor: ${targetMentor.name} (${targetMentor.designation})`
    );

    addNotification(
      'New Student Assigned Under You',
      `Student ${student.name} (${student.usn}) has chosen you as their official Faculty Mentor.`,
      'INFO',
      'FACULTY_MENTOR',
      targetMentor.userId,
      targetMentor.departmentId
    );

    try {
      fetch('/api/student/select-mentor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('DIGITAL_MENTOR_AUTH_TOKEN') || ''}`,
        },
        body: JSON.stringify({ mentorId: targetMentor.id }),
      }).catch(() => {});
    } catch {}

    return {
      success: true,
      message: `Faculty mentor ${targetMentor.name} successfully linked to your profile!`,
    };
  };

  // 6B. ASSIGNED STUDENT CREDENTIALS EXCEL IMPORT (Requirement 3, 4 & 6 - Mentor/Admin Only)
  const importAssignedStudentCredentials = async (
    mentorId: string,
    records: {
      name: string;
      usn: string;
      branch?: string;
      semester?: number;
      password?: string;
      phone?: string;
      email?: string;
      section?: string;
    }[]
  ): Promise<{ imported: number; errors: string[] }> => {
    if (!currentUser || currentUser.role === 'STUDENT') {
      return {
        imported: 0,
        errors: ['Unauthorized: Only registered Faculty Mentors or Administrators can provision student accounts.'],
      };
    }

    let imported = 0;
    const errors: string[] = [];

    const mentor = state.mentors.find((m: Mentor) => m.id === mentorId);
    if (!mentor) {
      return { imported: 0, errors: ['Faculty mentor record not found.'] };
    }

    if (currentUser.role === 'FACULTY_MENTOR' && mentor.userId !== currentUser.id) {
      return {
        imported: 0,
        errors: ['Forbidden: You can only provision student accounts assigned under your own mentor profile.'],
      };
    }

    // Count existing mentees under this mentor (Requirement: max 10 students limit)
    const currentMentees = state.students.filter(
      (s: Student) =>
        s.mentorId === mentor.id ||
        s.mentorId === mentor.userId ||
        (mentor.loginId && s.mentorId?.toLowerCase() === mentor.loginId.toLowerCase())
    );

    let remainingSlots = 10 - currentMentees.length;
    if (remainingSlots <= 0) {
      return {
        imported: 0,
        errors: [`Mentor capacity reached: Maximum 10 students allowed under one mentor (${currentMentees.length}/10).`],
      };
    }

    const newUsers: User[] = [];
    const newStudents: Student[] = [];
    const serverSyncRecords: {
      name: string;
      usn: string;
      branch?: string;
      semester?: number;
      password: string;
      phone?: string;
      email?: string;
      section?: string;
    }[] = [];
    const today = new Date().toISOString().split('T')[0];

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      if (remainingSlots <= 0) {
        errors.push(`Row ${i + 1} (${row.name || row.usn}): Quota limit reached (maximum 10 students per mentor). Remaining rows were skipped.`);
        break;
      }

      const cleanUsn = (row.usn || '').trim().toUpperCase();
      const cleanName = (row.name || '').trim();
      const rawPassword = (row.password || '').trim() || `${cleanUsn.toLowerCase()}@123`;

      if (!cleanUsn || !cleanName) {
        errors.push(`Row ${i + 1}: Both Student Name and USN are required.`);
        continue;
      }

      // Check duplicate USN
      if (
        state.users.some((u: User) => u.loginId.toLowerCase() === cleanUsn.toLowerCase()) ||
        newUsers.some((u: User) => u.loginId.toLowerCase() === cleanUsn.toLowerCase())
      ) {
        errors.push(`Row ${i + 1}: Student with USN "${cleanUsn}" already exists in the system.`);
        continue;
      }

      const hashedPassword = await hashPassword(rawPassword);
      const userId = `user-stud-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const studentId = `stud-${Date.now()}-${i}`;

      const user: User = {
        id: userId,
        loginId: cleanUsn,
        name: cleanName,
        email: row.email?.trim() || `${cleanUsn.toLowerCase()}@college.edu.in`,
        phone: row.phone?.trim() || '+91 80000 00000',
        role: 'STUDENT',
        departmentId: mentor.departmentId,
        branchId: row.branch || mentor.departmentId,
        active: true,
        createdAt: today,
        passwordHash: hashedPassword,
      };

      const stud: Student = {
        id: studentId,
        userId: userId,
        usn: cleanUsn,
        name: cleanName,
        email: user.email,
        phone: user.phone || '',
        departmentId: mentor.departmentId,
        branchId: row.branch || mentor.departmentId,
        batchId: 'batch-2023',
        sectionId: row.section ? `sec-${row.section.toLowerCase()}` : 'sec-a',
        semester: Number(row.semester) || 4,
        mentorId: mentor.id,
        active: true,
        admissionDate: today,
      };

      newUsers.push(user);
      newStudents.push(stud);
      serverSyncRecords.push({
        name: cleanName,
        usn: cleanUsn,
        branch: row.branch || mentor.departmentId,
        semester: Number(row.semester) || 4,
        password: rawPassword,
        phone: user.phone,
        email: user.email,
        section: row.section,
      });
      remainingSlots--;
      imported++;
    }

    if (newUsers.length > 0) {
      setState((prev: any) => ({
        ...prev,
        users: [...prev.users, ...newUsers],
        students: [...prev.students, ...newStudents],
      }));

      // Persist mentor-provisioned student credentials on the server so students can log in via /api/auth/login
      try {
        const token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
        if (token) {
          await fetch('/api/mentor/students/bulk-import', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ mentorId: mentor.id, records: serverSyncRecords }),
          }).catch(() => {});
        }
      } catch {}

      addAuditLog(
        'IMPORT_CREDENTIALS',
        'Students',
        mentor.id,
        mentor.name,
        `Faculty mentor ${mentor.name} imported ${imported} assigned student credentials via Excel/CSV`
      );

      addNotification(
        'Student Credentials Uploaded',
        `${imported} student accounts provisioned under mentor ${mentor.name}.`,
        'SUCCESS',
        'MAIN_ADMIN'
      );
    }

    return { imported, errors };
  };

  // 6C. MENTOR–MENTEE TWO-WAY COMMUNICATION SYSTEM (Requirement 5)
  const sendCommunicationMessage = (msg: {
    mentorId: string;
    studentId?: string;
    senderId: string;
    senderName: string;
    senderRole: 'FACULTY_MENTOR' | 'STUDENT';
    type: 'PUBLIC' | 'PRIVATE';
    content: string;
  }) => {
    if (!msg.content.trim()) return;

    const newMessage: CommunicationMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mentorId: msg.mentorId,
      studentId: msg.studentId || '',
      senderId: msg.senderId,
      senderName: msg.senderName,
      senderRole: msg.senderRole,
      type: msg.type,
      content: msg.content.trim(),
      timestamp: new Date().toISOString(),
    };

    setState((prev: any) => ({
      ...prev,
      communicationMessages: [...(prev.communicationMessages || []), newMessage],
    }));

    addAuditLog(
      'COMMUNICATION',
      'Auth',
      newMessage.id,
      msg.senderName,
      `${msg.senderRole} sent a ${msg.type.toLowerCase()} message in mentor group`
    );
  };

  // 7. DAILY ATTENDANCE (Section 14 & 15)
  // Attendance -> Attendance Percentage -> Student Profile -> Mentor Dashboard -> Performance Analysis -> Risk Analysis -> Alerts
  const recordDailyAttendance = (data: {
    branchId: string;
    batchId: string;
    sectionId: string;
    semester: number;
    subjectId: string;
    date: string;
    branchName?: string;
    batchName?: string;
    sectionName?: string;
    subjectCode?: string;
    subjectName?: string;
    entries: { studentId: string; status: 'PRESENT' | 'ABSENT' | 'LATE' }[];
  }) => {
    const mentorId = currentUser?.role === 'FACULTY_MENTOR' ? (state.mentors.find((m: Mentor) => m.userId === currentUser.id)?.id || currentUser?.id || 'faculty-mentor') : 'admin-override';

    // If custom subject was entered manually, ensure it's recorded in subjects list
    const updatedSubjects: Subject[] = [...state.subjects];
    if (data.subjectCode && data.subjectName) {
      const exists = updatedSubjects.some(
        (s: Subject) => s.id === data.subjectId || s.code.toLowerCase() === data.subjectCode?.toLowerCase()
      );
      if (!exists) {
        updatedSubjects.push({
          id: data.subjectId || `sub-custom-${Date.now().toString().slice(-4)}`,
          code: data.subjectCode.trim(),
          name: data.subjectName.trim(),
          semester: data.semester,
          branchId: data.branchId || 'br-ise',
          departmentId: data.branchId || 'dept-ise',
          credits: 4,
        });
      }
    }

    // Remove existing duplicates for that same subject & date
    const filtered = state.attendance.filter(
      (a: AttendanceEntry) => !(a.subjectId === data.subjectId && a.date === data.date && data.entries.some((e) => e.studentId === a.studentId))
    );

    const newEntries: AttendanceEntry[] = data.entries.map((e, idx) => ({
      id: `att-${Date.now()}-${idx}`,
      studentId: e.studentId,
      subjectId: data.subjectId,
      date: data.date,
      status: e.status,
      markedByMentorId: mentorId,
      batchId: data.batchId,
      sectionId: data.sectionId,
      semester: data.semester,
      branchName: data.branchName,
      batchName: data.batchName,
      sectionName: data.sectionName,
      subjectCode: data.subjectCode,
      subjectName: data.subjectName,
    }));

    setState((prev: any) => ({
      ...prev,
      subjects: updatedSubjects,
      attendance: [...filtered, ...newEntries],
    }));

    addAuditLog(
      'MARK_ATTENDANCE',
      'Attendance',
      data.subjectId,
      data.subjectName || data.subjectCode || 'Subject',
      `Recorded attendance for ${newEntries.length} students on ${data.date}.`
    );

    // Trigger auto smart risk check and alert if any student drops below 75%
    data.entries.forEach((e) => {
      if (e.status === 'ABSENT') {
        const student = state.students.find((s: Student) => s.id === e.studentId);
        if (student) {
          const stats = getStudentAttendanceSummary(student.id);
          if (stats.overallPercentage < 75) {
            addNotification(
              'Low Attendance Alert',
              `Student ${student.name} (${student.usn}) has attendance at ${stats.overallPercentage}%, falling below the 75% compliance threshold.`,
              'WARNING',
              'FACULTY_MENTOR',
              undefined,
              student.departmentId
            );
          }
        }
      }
    });
  };

  const importAttendanceCSV = (
    records: {
      usn: string;
      subjectCode: string;
      date: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE';
      studentName?: string;
      subjectName?: string;
      semester?: number;
    }[]
  ) => {
    let imported = 0;
    const errors: string[] = [];
    const newEntries: AttendanceEntry[] = [];
    const newStudents: Student[] = [];
    const newUsers: User[] = [];
    const newSubjects: Subject[] = [];

    records.forEach((row, i) => {
      const usnClean = (row.usn || '').trim().toUpperCase();
      const subCode = (row.subjectCode || '21IS41').trim().toUpperCase();
      const attDate = row.date || new Date().toISOString().split('T')[0];
      const attStatus = (row.status || 'PRESENT').toUpperCase() as 'PRESENT' | 'ABSENT' | 'LATE';

      if (!usnClean) {
        errors.push(`Row ${i + 1}: Missing student USN.`);
        return;
      }

      // Find or dynamically create student
      let student =
        state.students.find((s: Student) => s.usn.toLowerCase() === usnClean.toLowerCase()) ||
        newStudents.find((s: Student) => s.usn.toLowerCase() === usnClean.toLowerCase());

      if (!student) {
        const uid = `user-stud-auto-${Date.now()}-${i}`;
        const sid = `stud-auto-${Date.now()}-${i}`;
        const autoName = row.studentName?.trim() || `Student ${usnClean}`;
        student = {
          id: sid,
          userId: uid,
          usn: usnClean,
          name: autoName,
          email: `${usnClean.toLowerCase()}@college.edu.in`,
          phone: '+91 80000 00000',
          departmentId: currentUser?.departmentId || 'dept-ise',
          branchId: 'br-ise',
          batchId: 'batch-2327',
          sectionId: 'sec-ise-a',
          semester: row.semester || 4,
          mentorId: currentUser?.id,
          active: true,
          admissionDate: new Date().toISOString().split('T')[0],
        };
        newStudents.push(student);
        newUsers.push({
          id: uid,
          loginId: usnClean,
          name: autoName,
          email: student.email,
          role: 'STUDENT',
          departmentId: student.departmentId,
          active: true,
          createdAt: new Date().toISOString().split('T')[0],
        });
      }

      // Find or dynamically create subject
      let subject =
        state.subjects.find((s: Subject) => s.code.toLowerCase() === subCode.toLowerCase()) ||
        newSubjects.find((s: Subject) => s.code.toLowerCase() === subCode.toLowerCase());

      if (!subject) {
        subject = {
          id: `sub-auto-${Date.now()}-${i}`,
          code: subCode,
          name: row.subjectName || subCode,
          semester: student.semester || 4,
          credits: 3,
          departmentId: student.departmentId || currentUser?.departmentId || 'dept-ise',
          branchId: student.branchId || 'br-ise',
        };
        newSubjects.push(subject);
      }

      newEntries.push({
        id: `att-csv-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
        studentId: student.id,
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectName: subject.name,
        date: attDate,
        status: attStatus,
        markedByMentorId: currentUser?.id || 'csv-import',
        batchId: student.batchId || 'batch-2327',
        sectionId: student.sectionId || 'sec-ise-a',
        semester: student.semester || 4,
      });

      imported++;
    });

    if (imported > 0) {
      setState((prev: any) => ({
        ...prev,
        attendance: [...prev.attendance, ...newEntries],
        students: newStudents.length > 0 ? [...prev.students, ...newStudents] : prev.students,
        users: newUsers.length > 0 ? [...prev.users, ...newUsers] : prev.users,
        subjects: newSubjects.length > 0 ? [...prev.subjects, ...newSubjects] : prev.subjects,
      }));

      addAuditLog(
        'IMPORT_EXCEL',
        'Attendance',
        `bulk-${imported}`,
        'Attendance Excel/CSV Upload',
        `Successfully imported ${imported} attendance records across ${records.length} rows`
      );

      addNotification(
        'Attendance Records Imported',
        `Successfully processed and saved ${imported} attendance entries from uploaded spreadsheet.`,
        'SUCCESS',
        'FACULTY_MENTOR',
        currentUser?.id,
        currentUser?.departmentId
      );
    }

    return { imported, errors };
  };

  // 8. IA MARKS (Section 16)
  const saveIAMarks = (marks: Omit<IAMarksRecord, 'id' | 'updatedAt' | 'bestOfAverage'>) => {
    // Best of average formula: average of best 2 IA tests + assignment
    const ias = [marks.ia1 || 0, marks.ia2 || 0, marks.ia3 || 0].sort((a, b) => b - a);
    const bestTwoAvg = (ias[0] + ias[1]) / 2;
    const totalScore = Number((bestTwoAvg + (marks.assignment || 0)).toFixed(1));

    const existingIndex = state.iaMarks.findIndex(
      (m: IAMarksRecord) => m.studentId === marks.studentId && m.subjectId === marks.subjectId && m.semester === marks.semester
    );

    const record: IAMarksRecord = {
      id: existingIndex >= 0 ? state.iaMarks[existingIndex].id : `ia-${Date.now()}`,
      ...marks,
      bestOfAverage: totalScore,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    setState((prev: any) => {
      const updated = [...prev.iaMarks];
      if (existingIndex >= 0) {
        updated[existingIndex] = record;
      } else {
        updated.push(record);
      }
      return { ...prev, iaMarks: updated };
    });

    const stud = state.students.find((s: Student) => s.id === marks.studentId);
    const subj = state.subjects.find((s: Subject) => s.id === marks.subjectId);
    addAuditLog('UPDATE', 'IA Marks', record.id, `${stud?.usn} - ${subj?.code}`, `Updated IA marks: Best of Avg = ${totalScore}`);
  };

  const importIAMarksCSV = (
    records: {
      usn: string;
      subjectCode: string;
      semester: number;
      ia1: number;
      ia2: number;
      ia3: number;
      assignment: number;
      studentName?: string;
      subjectName?: string;
    }[]
  ) => {
    let imported = 0;
    const errors: string[] = [];
    const newStudents: Student[] = [];
    const newUsers: User[] = [];
    const newSubjects: Subject[] = [];
    const recordsToSave: Omit<IAMarksRecord, 'id' | 'updatedAt' | 'bestOfAverage'>[] = [];

    records.forEach((row, i) => {
      const usnClean = (row.usn || '').trim().toUpperCase();
      const subCode = (row.subjectCode || '21IS41').trim().toUpperCase();

      if (!usnClean) {
        errors.push(`Row ${i + 1}: Missing student USN.`);
        return;
      }

      // Find or dynamically create student
      let student =
        state.students.find((s: Student) => s.usn.toLowerCase() === usnClean.toLowerCase()) ||
        newStudents.find((s: Student) => s.usn.toLowerCase() === usnClean.toLowerCase());

      if (!student) {
        const uid = `user-stud-auto-${Date.now()}-${i}`;
        const sid = `stud-auto-${Date.now()}-${i}`;
        const autoName = row.studentName?.trim() || `Student ${usnClean}`;
        student = {
          id: sid,
          userId: uid,
          usn: usnClean,
          name: autoName,
          email: `${usnClean.toLowerCase()}@college.edu.in`,
          phone: '+91 80000 00000',
          departmentId: currentUser?.departmentId || 'dept-ise',
          branchId: 'br-ise',
          batchId: 'batch-2327',
          sectionId: 'sec-ise-a',
          semester: Number(row.semester) || 4,
          mentorId: currentUser?.id,
          active: true,
          admissionDate: new Date().toISOString().split('T')[0],
        };
        newStudents.push(student);
        newUsers.push({
          id: uid,
          loginId: usnClean,
          name: autoName,
          email: student.email,
          role: 'STUDENT',
          departmentId: student.departmentId,
          active: true,
          createdAt: new Date().toISOString().split('T')[0],
        });
      }

      // Find or dynamically create subject
      let subject =
        state.subjects.find((s: Subject) => s.code.toLowerCase() === subCode.toLowerCase()) ||
        newSubjects.find((s: Subject) => s.code.toLowerCase() === subCode.toLowerCase());

      if (!subject) {
        subject = {
          id: `sub-auto-${Date.now()}-${i}`,
          code: subCode,
          name: row.subjectName || subCode,
          semester: student.semester || 4,
          credits: 3,
          departmentId: student.departmentId || currentUser?.departmentId || 'dept-ise',
          branchId: student.branchId || 'br-ise',
        };
        newSubjects.push(subject);
      }

      recordsToSave.push({
        studentId: student.id,
        subjectId: subject.id,
        semester: Number(row.semester) || student.semester || 4,
        ia1: Number(row.ia1) || 0,
        ia2: Number(row.ia2) || 0,
        ia3: Number(row.ia3) || 0,
        assignment: Number(row.assignment) || 0,
        maxMarksPerIA: 30,
        markedByMentorId: currentUser?.id || 'sys',
      });
      imported++;
    });

    if (newStudents.length > 0 || newSubjects.length > 0) {
      setState((prev: any) => ({
        ...prev,
        students: newStudents.length > 0 ? [...prev.students, ...newStudents] : prev.students,
        users: newUsers.length > 0 ? [...prev.users, ...newUsers] : prev.users,
        subjects: newSubjects.length > 0 ? [...prev.subjects, ...newSubjects] : prev.subjects,
      }));
    }

    recordsToSave.forEach((rec) => {
      saveIAMarks(rec);
    });

    if (imported > 0) {
      addNotification(
        'IA Marks Records Imported',
        `Successfully uploaded and recorded ${imported} IA score records.`,
        'SUCCESS',
        'FACULTY_MENTOR',
        currentUser?.id,
        currentUser?.departmentId
      );
    }

    return { imported, errors };
  };

  // 9. SEMESTER MARKS (Section 17)
  const saveSemesterMarks = (marks: Omit<SemesterMarksRecord, 'id'>) => {
    const total = marks.internalMarks + marks.externalMarks;
    let grade = 'F';
    let gradePoint = 0;
    if (total >= 90) { grade = 'S'; gradePoint = 10; }
    else if (total >= 80) { grade = 'A'; gradePoint = 9; }
    else if (total >= 70) { grade = 'B'; gradePoint = 8; }
    else if (total >= 60) { grade = 'C'; gradePoint = 7; }
    else if (total >= 50) { grade = 'D'; gradePoint = 6; }
    else if (total >= 40) { grade = 'E'; gradePoint = 4; }

    const record: SemesterMarksRecord = {
      ...marks,
      id: `sem-rec-${Date.now()}`,
      totalMarks: total,
      grade,
      gradePoint,
    };

    setState((prev: any) => ({
      ...prev,
      semesterMarks: [...prev.semesterMarks, record],
    }));

    addAuditLog('UPDATE', 'Semester Marks', record.id, record.subjectId, `Saved semester marks: Total ${total}, Grade ${grade}`);
  };

  // 10. EXTRA ACTIVITIES & VERIFICATION (Section 20 & 21)
  const submitExtraActivity = (activity: Omit<ExtraActivity, 'id' | 'status' | 'submittedAt'>) => {
    const newActivity: ExtraActivity = {
      ...activity,
      id: `act-${Date.now()}`,
      status: 'Pending',
      submittedAt: new Date().toISOString().split('T')[0],
    };

    setState((prev: any) => ({
      ...prev,
      extraActivities: [newActivity, ...prev.extraActivities],
    }));

    const student = state.students.find((s: Student) => s.id === activity.studentId);
    addAuditLog('CREATE', 'Extra Activities', newActivity.id, newActivity.title, `Submitted extra activity by ${student?.usn}`);

    // Notify assigned mentor
    if (student?.mentorId) {
      const mentor = state.mentors.find((m: Mentor) => m.id === student.mentorId);
      addNotification(
        'New Activity for Verification',
        `Mentee ${student.name} (${student.usn}) submitted "${newActivity.title}" for verification.`,
        'INFO',
        'FACULTY_MENTOR',
        mentor?.userId,
        student.departmentId
      );
    }
  };

  const verifyExtraActivity = (activityId: string, status: 'Approved' | 'Rejected', remarks: string) => {
    const mentorId = state.mentors.find((m: Mentor) => m.userId === currentUser?.id)?.id || currentUser?.id || 'faculty-mentor';
    const activity = state.extraActivities.find((a: ExtraActivity) => a.id === activityId);
    if (!activity) return;

    setState((prev: any) => ({
      ...prev,
      extraActivities: prev.extraActivities.map((a: ExtraActivity) =>
        a.id === activityId
          ? {
              ...a,
              status,
              mentorRemarks: remarks,
              verifiedByMentorId: mentorId,
              verifiedAt: new Date().toISOString().split('T')[0],
            }
          : a
      ),
    }));

    addAuditLog(status === 'Approved' ? 'APPROVE' : 'REJECT', 'Extra Activities', activityId, activity.title, `Activity marked ${status}. Remarks: ${remarks}`);

    const student = state.students.find((s: Student) => s.id === activity.studentId);
    if (student) {
      addNotification(
        `Activity ${status}`,
        `Your submission "${activity.title}" was ${status.toLowerCase()} by your mentor. Feedback: ${remarks}`,
        status === 'Approved' ? 'SUCCESS' : 'WARNING',
        'STUDENT',
        student.userId,
        student.departmentId
      );
    }
  };

  // 11. MENTORING SESSIONS & ACTION PLANS (Section 23 & 24)
  const createMentoringSession = (session: Omit<MentoringSession, 'id' | 'createdAt'>) => {
    const newSession: MentoringSession = {
      ...session,
      id: `sess-${Date.now()}`,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };

    setState((prev: any) => ({
      ...prev,
      mentoringSessions: [newSession, ...prev.mentoringSessions],
    }));

    const student = state.students.find((s: Student) => s.id === session.studentId);
    addAuditLog('CREATE', 'Mentoring', newSession.id, student?.name || 'Student', `Conducted mentoring session with ${student?.usn}`);

    if (student) {
      addNotification(
        'Mentoring Session Logged',
        `A mentoring session was recorded by your mentor on ${session.date}. Follow-up scheduled for ${session.followUpDate}.`,
        'INFO',
        'STUDENT',
        student.userId,
        student.departmentId
      );
    }
  };

  const createActionPlan = (plan: Omit<ActionPlan, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newPlan: ActionPlan = {
      ...plan,
      id: `actplan-${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
    };

    setState((prev: any) => ({
      ...prev,
      actionPlans: [newPlan, ...prev.actionPlans],
    }));

    const student = state.students.find((s: Student) => s.id === plan.studentId);
    addAuditLog('CREATE', 'Action Plans', newPlan.id, student?.name || 'Action Plan', `Created action plan with target ${plan.targetDate}`);

    if (student) {
      addNotification(
        'New Action Plan Assigned',
        `An action plan regarding "${plan.problem}" has been created with target completion by ${plan.targetDate}.`,
        'ALERT',
        'STUDENT',
        student.userId,
        student.departmentId
      );
    }
  };

  const updateActionPlanStatus = (id: string, status: ActionPlan['status'], notes?: string) => {
    setState((prev: any) => ({
      ...prev,
      actionPlans: prev.actionPlans.map((p: ActionPlan) =>
        p.id === id
          ? {
              ...p,
              status,
              progressNotes: notes ? `${p.progressNotes ? p.progressNotes + ' | ' : ''}${notes}` : p.progressNotes,
              updatedAt: new Date().toISOString().split('T')[0],
            }
          : p
      ),
    }));

    addAuditLog('UPDATE', 'Action Plans', id, id, `Updated status to ${status}`);
  };

  // 12. SMART RISK DETECTION & ATTENDANCE SUMMARY (Sections 25, 26, 27, 28)
  const getStudentAttendanceSummary = (studentId: string) => {
    const entries = state.attendance.filter((a: AttendanceEntry) => a.studentId === studentId);
    if (entries.length === 0) {
      return { overallPercentage: 85, subjects: [] };
    }

    const totalAttended = entries.filter((e: AttendanceEntry) => e.status === 'PRESENT').length;
    const overallPercentage = Math.round((totalAttended / entries.length) * 100);

    // Group by subject
    const subjectMap: Record<string, { total: number; attended: number }> = {};
    entries.forEach((e: AttendanceEntry) => {
      if (!subjectMap[e.subjectId]) {
        subjectMap[e.subjectId] = { total: 0, attended: 0 };
      }
      subjectMap[e.subjectId].total += 1;
      if (e.status === 'PRESENT') {
        subjectMap[e.subjectId].attended += 1;
      }
    });

    const subjects = Object.entries(subjectMap).map(([subjectId, stats]) => {
      const subj = state.subjects.find((s: Subject) => s.id === subjectId);
      return {
        subjectId,
        code: subj?.code || 'SUB',
        name: subj?.name || 'Subject',
        total: stats.total,
        attended: stats.attended,
        percentage: Math.round((stats.attended / stats.total) * 100),
      };
    });

    return { overallPercentage, subjects };
  };

  const getStudentRiskAnalysis = (studentId: string): RiskAnalysis => {
    const attSummary = getStudentAttendanceSummary(studentId);
    const marksList = state.iaMarks.filter((m: IAMarksRecord) => m.studentId === studentId);

    let iaAvgPercent = 75;
    let trend: RiskAnalysis['trend'] = 'Stable';

    if (marksList.length > 0) {
      const totalIaPercent = marksList.reduce((acc: number, m: IAMarksRecord) => {
        // Best of avg is out of 50 (or maxMarksPerIA + assignment)
        const max = (m.maxMarksPerIA || 30) + 20;
        return acc + (m.bestOfAverage / max) * 100;
      }, 0);
      iaAvgPercent = Math.round(totalIaPercent / marksList.length);

      // Check IA trend across tests
      let test1Sum = 0;
      let test2Sum = 0;
      marksList.forEach((m: IAMarksRecord) => {
        test1Sum += m.ia1;
        test2Sum += m.ia2;
      });
      if (test2Sum > test1Sum + 2) trend = 'Improving';
      else if (test2Sum < test1Sum - 2) trend = 'Declining';
    }

    const reasons: string[] = [];
    const recommendations: string[] = [];

    let riskLevel: RiskAnalysis['riskLevel'] = 'GREEN';

    // Section 25 Rules:
    // RED: Attendance < 65% OR IA Avg < 45%
    // YELLOW: Attendance 65-74% OR IA Avg 45-59% OR Declining
    // GREEN: Attendance >= 75% AND IA Avg >= 60%
    if (attSummary.overallPercentage < 65) {
      riskLevel = 'RED';
      reasons.push(`Attendance critical at ${attSummary.overallPercentage}% (VTU minimum requirement is 75%).`);
    } else if (attSummary.overallPercentage < 75) {
      riskLevel = 'YELLOW';
      reasons.push(`Attendance borderline at ${attSummary.overallPercentage}%, requiring close monitoring.`);
    }

    if (iaAvgPercent < 45) {
      riskLevel = 'RED';
      reasons.push(`Internal Assessment score average critically low at ${iaAvgPercent}%.`);
    } else if (iaAvgPercent < 60) {
      if (riskLevel !== 'RED') riskLevel = 'YELLOW';
      reasons.push(`Internal Assessment score average below target at ${iaAvgPercent}%.`);
    }

    if (trend === 'Declining') {
      if (riskLevel === 'GREEN') riskLevel = 'YELLOW';
      reasons.push('IA score progression shows declining performance from IA 1 to IA 2.');
    }

    // Check open action plans
    const openPlans = state.actionPlans.filter(
      (p: ActionPlan) => p.studentId === studentId && (p.status === 'Pending' || p.status === 'In Progress')
    );
    if (openPlans.length > 0) {
      reasons.push(`${openPlans.length} active action plan(s) currently under follow-up.`);
    }

    // Section 28: Mentor Recommendations
    if (riskLevel === 'RED') {
      recommendations.push('Schedule urgent face-to-face mentoring session within 48 hours.');
      recommendations.push('Generate automated parent communication regarding attendance shortage.');
      recommendations.push('Enroll student in department remedial tutorial classes and assign peer buddy.');
    } else if (riskLevel === 'YELLOW') {
      recommendations.push('Send attendance reminder notification to student.');
      recommendations.push('Review problem areas in IA 2 and schedule 15-minute counseling session.');
      recommendations.push('Create targeted 2-week Action Plan with concrete progress milestones.');
    } else {
      recommendations.push('Maintain consistent academic momentum; encourage submission of hackathon/certifications.');
      recommendations.push('Nominate for department honor societies and research co-authorships.');
    }

    return {
      studentId,
      riskLevel,
      attendancePercentage: attSummary.overallPercentage,
      iaAverage: iaAvgPercent,
      trend,
      reasons: reasons.length > 0 ? reasons : ['Attendance and academic marks meet high performance criteria.'],
      recommendations,
    };
  };

  const markNotificationRead = (id: string) => {
    setState((prev: any) => ({
      ...prev,
      notifications: prev.notifications.map((n: NotificationItem) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev: any) => ({
      ...prev,
      notifications: prev.notifications.map((n: NotificationItem) => ({ ...n, read: true })),
    }));
  };



  const resetAllDataToDefaults = () => {
    if (currentUser && currentUser.role !== 'MAIN_ADMIN' && currentUser.role !== 'DEPT_ADMIN') {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setState(emptyInitialState);
    setCurrentUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentRole: currentUser?.role || null,
        departments: (state.departments && state.departments.length > 0) ? state.departments : STANDARD_COLLEGE_DEPARTMENTS,
        branches: (state.branches && state.branches.length > 0) ? state.branches : STANDARD_COLLEGE_BRANCHES,
        academicYears: (state.academicYears && state.academicYears.length > 0) ? state.academicYears : [
          { id: 'ay-2023-2024', year: '2023-2024', isCurrent: false },
          { id: 'ay-2024-2025', year: '2024-2025', isCurrent: false },
          { id: 'ay-2025-2026', year: '2025-2026', isCurrent: true },
        ],
        batches: (state.batches && state.batches.length > 0) ? state.batches : STANDARD_COLLEGE_BATCHES,
        sections: (state.sections && state.sections.length > 0) ? state.sections : STANDARD_COLLEGE_SECTIONS,
        subjects: (state.subjects && state.subjects.length > 0) ? state.subjects : STANDARD_COLLEGE_SUBJECTS,
        users: state.users,
        mentors: state.mentors,
        students: state.students,
        attendance: state.attendance,
        iaMarks: state.iaMarks,
        semesterMarks: state.semesterMarks,
        extraActivities: state.extraActivities,
        mentoringSessions: state.mentoringSessions,
        actionPlans: state.actionPlans,
        auditLogs: state.auditLogs,
        notifications: state.notifications,
        communicationMessages: state.communicationMessages || [],

        loginAdmin,
        loginMentor,
        loginStudent,
        registerMentor,
        registerStudent,
        logout,
        switchUserRole,

        addDepartment,
        updateDepartment,
        toggleDepartmentStatus,

        addBranch,
        addBatch,
        addSection,
        addSubject,

        addMentor,
        updateMentor,
        toggleMentorStatus,
        importMentors,
        deregisterFacultyMentor,

        addStudent,
        updateStudent,
        toggleStudentStatus,
        importStudents,
        importAssignedStudentCredentials,

        assignMentees,
        removeMentee,
        reassignMentee,
        selectStudentMentor,
        sendCommunicationMessage,

        createAccount,
        resetUserPassword,
        toggleUserActive,
        toggleMentorAddStudentPermission,

        recordDailyAttendance,
        importAttendanceCSV,

        saveIAMarks,
        importIAMarksCSV,

        saveSemesterMarks,

        submitExtraActivity,
        verifyExtraActivity,

        createMentoringSession,
        createActionPlan,
        updateActionPlanStatus,

        getStudentRiskAnalysis,
        getStudentAttendanceSummary,

        markNotificationRead,
        markAllNotificationsRead,
        resetAllDataToDefaults,

        // Offline & Sync Engine
        isOnline,
        isSimulatedOffline,
        toggleSimulatedOffline,
        pendingSyncQueue,
        pendingSyncCount: pendingSyncQueue.length,
        isSynchronizing,
        lastSyncTime,
        synchronizePendingRecords,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};