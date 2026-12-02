import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import type {
  User,
  Institution,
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

export interface StudentCredentialsResult {
  usn: string;
  email: string;
  initialPassword: string;
  institutionName: string;
}

interface AppContextType {
  currentUser: User | null;
  currentRole: UserRole | null;
  currentInstitution: Institution | null;
  isDemoMode: boolean;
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

  // Auth, Institutional Passkey & Demo Sandbox
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ success: boolean; message: string }>;
  loginDemo: (role: 'FACULTY_MENTOR' | 'STUDENT') => Promise<{ success: boolean; message: string }>;
  resetDemoSandbox: () => Promise<void>;
  loginMentor: (
    loginId: string,
    password: string,
    institutionName?: string
  ) => Promise<{ success: boolean; message: string; requiresInstitution?: boolean }>;
  loginStudent: (
    loginId: string,
    password: string,
    institutionName?: string
  ) => Promise<{ success: boolean; message: string; requiresInstitution?: boolean }>;
  registerMentor: (data: {
    name: string;
    department: string;
    designation: string;
    email: string;
    phone?: string;
    loginId: string;
    password: string;
  }) => Promise<{ success: boolean; message: string }>;
  logout: () => void;

  // Institutional catalogs (Faculty scoped)
  addDepartment: (dept: Omit<Department, 'id' | 'createdAt'>) => void;
  updateDepartment: (id: string, updates: Partial<Department>) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  addBatch: (batch: Omit<Batch, 'id'>) => void;
  addSection: (section: Omit<Section, 'id'>) => void;
  addSubject: (subject: Omit<Subject, 'id'>) => void;

  // Faculty & Student provisioning
  updateMentor: (id: string, updates: Partial<Mentor>) => void;
  deregisterFacultyMentor: (mentorId: string) => Promise<{ success: boolean; message: string }>;

  addStudent: (studentData: {
    usn: string;
    name: string;
    email: string;
    phone?: string;
    department?: string;
    departmentId?: string;
    branchId?: string;
    batchId?: string;
    sectionId?: string;
    semester: number;
    parentName?: string;
    parentPhone?: string;
    password?: string;
  }) => Promise<{ success: boolean; message: string; credentials?: StudentCredentialsResult }>;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  importAssignedStudentCredentials: (
    mentorId: string,
    records: {
      name: string;
      usn: string;
      email?: string;
      department?: string;
      branch?: string;
      semester?: number;
      password?: string;
      phone?: string;
      section?: string;
    }[]
  ) => Promise<{
    imported: number;
    errors: string[];
    createdCredentials?: { usn: string; name: string; email: string; initialPassword: string }[];
  }>;

  // Communication System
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
  importAttendanceCSV: (
    records: {
      usn: string;
      subjectCode: string;
      date: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE';
      studentName?: string;
      subjectName?: string;
      semester?: number;
    }[]
  ) => { imported: number; errors: string[] };

  saveIAMarks: (marks: Omit<IAMarksRecord, 'id' | 'updatedAt' | 'bestOfAverage'>) => void;
  importIAMarksCSV: (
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
  ) => { imported: number; errors: string[] };

  saveSemesterMarks: (
    marks: Omit<SemesterMarksRecord, 'id' | 'totalMarks' | 'grade' | 'gradePoint'> & {
      totalMarks?: number;
      grade?: string;
      gradePoint?: number;
    }
  ) => Promise<{ success: boolean; message: string }>;

  // Activities & Verification
  submitExtraActivity: (activity: Omit<ExtraActivity, 'id' | 'status' | 'submittedAt'>) => void;
  verifyExtraActivity: (activityId: string, status: 'Approved' | 'Rejected', remarks: string) => void;

  // Mentoring & Action Plans
  createMentoringSession: (session: Omit<MentoringSession, 'id' | 'createdAt'>) => void;
  createActionPlan: (plan: Omit<ActionPlan, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateActionPlanStatus: (id: string, status: ActionPlan['status'], notes?: string) => void;

  // Intelligence
  getStudentRiskAnalysis: (studentId: string) => RiskAnalysis;
  getStudentAttendanceSummary: (studentId: string) => {
    overallPercentage: number;
    subjects: { subjectId: string; code: string; name: string; total: number; attended: number; percentage: number }[];
  };

  // Notifications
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

interface AppState {
  institution: Institution | null;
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

const emptyInitialState: AppState = {
  institution: null,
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
  users: [],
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
  const [state, setState] = useState<AppState>(emptyInitialState);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Store Bearer token exclusively in JS/React memory (never in localStorage or sessionStorage)
  const authTokenRef = useRef<string>('');

  const isOnline = true;
  const isSimulatedOffline = false;
  const toggleSimulatedOffline = () => {};
  const pendingSyncQueue: PendingSyncItem[] = [];
  const isSynchronizing = false;
  const lastSyncTime = null;
  const synchronizePendingRecords = async () => ({ success: true, syncedCount: 0, message: '' });

  useEffect(() => {
    try {
      [
        'DIGITAL_MENTOR_MENTEE_STORE_V1',
        'DIGITAL_MENTOR_MENTEE_STORE_V2',
        'DIGITAL_MENTOR_MENTEE_STORE_V3',
        'DIGITAL_MENTOR_MENTEE_STORE_V4',
        'DIGITAL_MENTOR_MENTEE_STORE_V5',
        'DIGITAL_MENTOR_MENTEE_STORE_V6',
        'DIGITAL_MENTOR_MENTEE_STORE_V7_RESET',
        'DIGITAL_MENTOR_USER_SESSION',
        'DIGITAL_MENTOR_AUTH_TOKEN',
      ].forEach((k) => localStorage.removeItem(k));
    } catch {}
  }, []);

  const apiFetch = async (url: string, options: RequestInit = {}) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (authTokenRef.current) {
      headers['Authorization'] = `Bearer ${authTokenRef.current}`;
    }
    return fetch(url, { ...options, headers });
  };

  const syncStateFromServer = async (tokenOverride?: string) => {
    const activeToken = tokenOverride || authTokenRef.current;
    if (!activeToken) return;

    try {
      const res = await fetch('/api/system/state', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setState((prev) => ({
        ...prev,
        institution: data.institution || null,
        departments: Array.isArray(data.departments) && data.departments.length > 0 ? data.departments : STANDARD_COLLEGE_DEPARTMENTS,
        branches: Array.isArray(data.branches) && data.branches.length > 0 ? data.branches : STANDARD_COLLEGE_BRANCHES,
        academicYears: Array.isArray(data.academicYears) && data.academicYears.length > 0 ? data.academicYears : prev.academicYears,
        batches: Array.isArray(data.batches) && data.batches.length > 0 ? data.batches : STANDARD_COLLEGE_BATCHES,
        sections: Array.isArray(data.sections) && data.sections.length > 0 ? data.sections : STANDARD_COLLEGE_SECTIONS,
        subjects: Array.isArray(data.subjects) && data.subjects.length > 0 ? data.subjects : STANDARD_COLLEGE_SUBJECTS,
        users: Array.isArray(data.users) ? data.users : [],
        mentors: Array.isArray(data.mentors) ? data.mentors : [],
        students: Array.isArray(data.students) ? data.students : [],
        attendance: Array.isArray(data.attendance) ? data.attendance : [],
        iaMarks: Array.isArray(data.iaMarks) ? data.iaMarks : [],
        semesterMarks: Array.isArray(data.semesterMarks) ? data.semesterMarks : [],
        extraActivities: Array.isArray(data.extraActivities) ? data.extraActivities : [],
        mentoringSessions: Array.isArray(data.mentoringSessions) ? data.mentoringSessions : [],
        actionPlans: Array.isArray(data.actionPlans) ? data.actionPlans : [],
        communicationMessages: Array.isArray(data.communicationMessages) ? data.communicationMessages : [],
        auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
        notifications: Array.isArray(data.notifications) ? data.notifications : [],
      }));
    } catch (err) {
      console.warn('Failed to synchronize state from backend:', err);
    }
  };

  const addNotification = (
    title: string,
    message: string,
    type: NotificationItem['type'] = 'INFO',
    targetRole?: UserRole,
    targetUserId?: string,
    deptId?: string
  ) => {
    const notif: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      institutionId: currentUser?.institutionId,
      title,
      message,
      type,
      targetRole,
      targetUserId,
      departmentId: deptId || currentUser?.departmentId,
      read: false,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };
    setState((prev) => ({
      ...prev,
      notifications: [notif, ...prev.notifications],
    }));
  };

  // -------------------------------------------------------------
  // 1. AUTHENTICATION, FACULTY REGISTRATION & DEMO SANDBOX
  // -------------------------------------------------------------

  const changeOwnPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!authTokenRef.current) {
      return { success: false, message: 'Session expired. Please sign in again.' };
    }
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { success: false, message: data?.error || 'Unable to change password.' };
      }
      await syncStateFromServer();
      return { success: true, message: data.message || 'Password updated securely.' };
    } catch {
      return { success: false, message: 'Server error while changing password.' };
    }
  };

  const loginDemo = async (
    role: 'FACULTY_MENTOR' | 'STUDENT'
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.token || !data?.user) {
        return { success: false, message: data?.error || 'Unable to start Demo session.' };
      }

      authTokenRef.current = data.token;
      setIsDemoMode(true);
      setCurrentUser({ ...data.user, isDemo: true });
      await syncStateFromServer(data.token);
      return { success: true, message: data.message || 'Entered DEMO Mode.' };
    } catch {
      return { success: false, message: 'Unable to connect to Demo sandbox server.' };
    }
  };

  const resetDemoSandbox = async () => {
    if (!isDemoMode || !authTokenRef.current) return;
    await apiFetch('/api/demo/reset', { method: 'POST' });
    await syncStateFromServer();
  };

  const performRoleLogin = async (
    loginId: string,
    password: string,
    expectedRole: 'FACULTY_MENTOR' | 'STUDENT',
    institutionName?: string
  ): Promise<{ success: boolean; message: string; requiresInstitution?: boolean }> => {
    const cleanLoginId = loginId.trim();
    if (!cleanLoginId || !password) {
      return { success: false, message: 'Email / Login ID and password are required.' };
    }

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: cleanLoginId,
          password,
          expectedRole,
          ...(institutionName?.trim() ? { institutionName: institutionName.trim() } : {}),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.success && data?.user && data?.token) {
        authTokenRef.current = data.token;
        setIsDemoMode(Boolean(data.isDemo));
        setCurrentUser({ ...data.user, isDemo: Boolean(data.isDemo) });
        await syncStateFromServer(data.token);
        return { success: true, message: data.message || `Welcome back, ${data.user.name}!` };
      }

      return {
        success: false,
        requiresInstitution: Boolean(data?.requiresInstitution),
        message: data?.error || 'Invalid login credentials. Please check your details and try again.',
      };
    } catch {
      return {
        success: false,
        message: 'Unable to authenticate with the server. Please check your connection and try again.',
      };
    }
  };

  const loginMentor = async (loginId: string, password: string, institutionName?: string) =>
    performRoleLogin(loginId, password, 'FACULTY_MENTOR', institutionName);

  const loginStudent = async (loginId: string, password: string, institutionName?: string) =>
    performRoleLogin(loginId, password, 'STUDENT', institutionName);

  const registerMentor: AppContextType['registerMentor'] = async (data) => {
    if (currentUser?.role === 'STUDENT') {
      return {
        success: false,
        message: 'Access denied. Student accounts cannot register as faculty.',
      };
    }

    try {
      const response = await fetch('/api/auth/register-mentor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result?.success || !result?.user || !result?.mentor) {
        return {
          success: false,
          message: result?.error || 'Unable to complete faculty registration.',
        };
      }

      return {
        success: true,
        message:
          result.message ||
          `Faculty Mentor account for "${result.mentor.name}" registered successfully! You can now sign in.`,
      };
    } catch {
      return {
        success: false,
        message: 'Unable to reach authentication server during faculty registration.',
      };
    }
  };

  const logout = () => {
    authTokenRef.current = '';
    setIsDemoMode(false);
    setCurrentUser(null);
    setState(emptyInitialState);
  };

  // -------------------------------------------------------------
  // 2. INSTITUTION-SCOPED CATALOGS & MENTOR ACCOUNT ACTIONS
  // -------------------------------------------------------------

  const addDepartment = (dept: Omit<Department, 'id' | 'createdAt'>) => {
    apiFetch('/api/departments', {
      method: 'POST',
      body: JSON.stringify(dept),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const updateDepartment = (id: string, updates: Partial<Department>) => {
    setState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) => (d.id === id ? { ...d, ...updates } : d)),
    }));
  };

  const addBranch = (branch: Omit<Branch, 'id'>) => {
    const newBranch: Branch = { ...branch, id: `br-${Date.now().toString().slice(-5)}` };
    setState((prev) => ({ ...prev, branches: [...prev.branches, newBranch] }));
  };

  const addBatch = (batch: Omit<Batch, 'id'>) => {
    const newBatch: Batch = { ...batch, id: `batch-${Date.now().toString().slice(-5)}` };
    setState((prev) => ({ ...prev, batches: [...prev.batches, newBatch] }));
  };

  const addSection = (section: Omit<Section, 'id'>) => {
    const newSec: Section = { ...section, id: `sec-${Date.now().toString().slice(-5)}` };
    setState((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
  };

  const addSubject = (subject: Omit<Subject, 'id'>) => {
    apiFetch('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(subject),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const updateMentor = (id: string, updates: Partial<Mentor>) => {
    setState((prev) => ({
      ...prev,
      mentors: prev.mentors.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    }));
  };

  const deregisterFacultyMentor = async (mentorId: string): Promise<{ success: boolean; message: string }> => {
    if (!currentUser || currentUser.role !== 'FACULTY_MENTOR') {
      return { success: false, message: 'Unauthorized.' };
    }
    const targetMentor = state.mentors.find((m) => m.id === mentorId);
    if (!targetMentor) {
      return { success: false, message: 'Faculty mentor record not found.' };
    }

    try {
      const res = await apiFetch('/api/auth/deregister-mentor', {
        method: 'POST',
        body: JSON.stringify({ mentorId, userId: targetMentor.userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, message: data?.error || 'Failed to deregister faculty account.' };
      }
      logout();
      return {
        success: true,
        message: data.message || 'Faculty mentor account deregistered.',
      };
    } catch {
      return { success: false, message: 'Server error during deregistration.' };
    }
  };

  // -------------------------------------------------------------
  // 3. STUDENT ACCOUNT CREATION (FACULTY-ONLY)
  // -------------------------------------------------------------

  const addStudent: AppContextType['addStudent'] = async (data) => {
    if (!currentUser || currentUser.role !== 'FACULTY_MENTOR') {
      return { success: false, message: 'Only registered Faculty / Mentors can create student accounts.' };
    }
    try {
      const res = await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result?.success) {
        return { success: false, message: result?.error || 'Unable to create student account.' };
      }
      await syncStateFromServer();
      return {
        success: true,
        message: result.message || 'Student account created successfully.',
        credentials: result.generatedCredentials,
      };
    } catch {
      return { success: false, message: 'Server error creating student account.' };
    }
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    })
      .then(async (res) => {
        if (res.ok) await syncStateFromServer();
      })
      .catch(() => {});
  };

  const importAssignedStudentCredentials: AppContextType['importAssignedStudentCredentials'] = async (
    _mentorId,
    records
  ) => {
    try {
      const res = await apiFetch('/api/mentor/students/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { imported: 0, errors: [data?.error || 'Import failed.'] };
      }
      await syncStateFromServer();
      return {
        imported: Number(data.imported) || 0,
        errors: Array.isArray(data.errors) ? data.errors : [],
        createdCredentials: Array.isArray(data.createdCredentials) ? data.createdCredentials : [],
      };
    } catch {
      return { imported: 0, errors: ['Server error importing student credentials.'] };
    }
  };

  // -------------------------------------------------------------
  // 4. COMMUNICATION, ATTENDANCE, IA, SEMESTER MARKS & MENTORING
  // -------------------------------------------------------------

  const sendCommunicationMessage: AppContextType['sendCommunicationMessage'] = (msg) => {
    if (!msg.content.trim()) return;
    apiFetch('/api/communication', {
      method: 'POST',
      body: JSON.stringify(msg),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const recordDailyAttendance: AppContextType['recordDailyAttendance'] = (data) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(data),
    })
      .then(async (res) => {
        if (res.ok) {
          await syncStateFromServer();
          addNotification(
            'Attendance Saved',
            `Recorded attendance for ${data.entries.length} students on ${data.date}.`,
            'SUCCESS',
            currentUser.role,
            currentUser.id
          );
        }
      })
      .catch(() => {});
  };

  const importAttendanceCSV: AppContextType['importAttendanceCSV'] = (records) => {
    if (!currentUser || currentUser.role === 'STUDENT') {
      return { imported: 0, errors: ['Read-only role cannot import attendance.'] };
    }
    const entries: any[] = [];
    const errors: string[] = [];

    records.forEach((row, i) => {
      const usnClean = (row.usn || '').trim().toUpperCase();
      const student = state.students.find((s) => s.usn.toUpperCase() === usnClean);
      if (!student) {
        errors.push(`Row ${i + 1}: Student USN '${usnClean}' not found in your assigned roster.`);
        return;
      }
      const subCode = (row.subjectCode || '21IS41').trim().toUpperCase();
      const subject = state.subjects.find((s) => s.code.toLowerCase() === subCode.toLowerCase());
      entries.push({
        studentId: student.id,
        subjectId: subject?.id || subCode,
        subjectCode: subCode,
        subjectName: row.subjectName || subject?.name || subCode,
        date: row.date || new Date().toISOString().split('T')[0],
        status: (row.status || 'PRESENT').toUpperCase(),
        semester: row.semester || student.semester || 4,
      });
    });

    if (entries.length > 0) {
      apiFetch('/api/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({ entries }),
      })
        .then(() => syncStateFromServer())
        .catch(() => {});
    }

    return { imported: entries.length, errors };
  };

  const saveIAMarks: AppContextType['saveIAMarks'] = (marks) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch('/api/marks/ia', {
      method: 'POST',
      body: JSON.stringify(marks),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const importIAMarksCSV: AppContextType['importIAMarksCSV'] = (records) => {
    if (!currentUser || currentUser.role === 'STUDENT') {
      return { imported: 0, errors: ['Read-only role cannot import IA marks.'] };
    }
    const payload: any[] = [];
    const errors: string[] = [];

    records.forEach((row, i) => {
      const usnClean = (row.usn || '').trim().toUpperCase();
      const student = state.students.find((s) => s.usn.toUpperCase() === usnClean);
      if (!student) {
        errors.push(`Row ${i + 1}: Student USN '${usnClean}' not found in your assigned roster.`);
        return;
      }
      const subCode = (row.subjectCode || '21IS41').trim().toUpperCase();
      const subject = state.subjects.find((s) => s.code.toLowerCase() === subCode.toLowerCase());
      payload.push({
        studentId: student.id,
        subjectId: subject?.id || subCode,
        semester: Number(row.semester) || student.semester || 4,
        ia1: Number(row.ia1) || 0,
        ia2: Number(row.ia2) || 0,
        ia3: Number(row.ia3) || 0,
        assignment: Number(row.assignment) || 0,
        maxMarksPerIA: 30,
      });
    });

    if (payload.length > 0) {
      apiFetch('/api/marks/ia/bulk', {
        method: 'POST',
        body: JSON.stringify({ records: payload }),
      })
        .then(() => syncStateFromServer())
        .catch(() => {});
    }

    return { imported: payload.length, errors };
  };

  const saveSemesterMarks: AppContextType['saveSemesterMarks'] = async (marks) => {
    if (!currentUser || currentUser.role === 'STUDENT') {
      return { success: false, message: 'Forbidden: Students have view-only access.' };
    }
    try {
      const res = await apiFetch('/api/marks/semester', {
        method: 'POST',
        body: JSON.stringify(marks),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { success: false, message: data?.error || 'Failed to save semester marks.' };
      }
      await syncStateFromServer();
      return { success: true, message: data.message || 'Semester result saved.' };
    } catch {
      return { success: false, message: 'Server error saving semester marks.' };
    }
  };

  const submitExtraActivity: AppContextType['submitExtraActivity'] = (activity) => {
    apiFetch('/api/activities', {
      method: 'POST',
      body: JSON.stringify(activity),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const verifyExtraActivity: AppContextType['verifyExtraActivity'] = (activityId, status, remarks) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch(`/api/activities/${activityId}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ status, remarks }),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const createMentoringSession: AppContextType['createMentoringSession'] = (session) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch('/api/mentoring/session', {
      method: 'POST',
      body: JSON.stringify(session),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const createActionPlan: AppContextType['createActionPlan'] = (plan) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch('/api/mentoring/action-plan', {
      method: 'POST',
      body: JSON.stringify(plan),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  const updateActionPlanStatus: AppContextType['updateActionPlanStatus'] = (id, status, notes) => {
    if (!currentUser || currentUser.role === 'STUDENT') return;
    apiFetch(`/api/mentoring/action-plan/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, progressNotes: notes }),
    })
      .then(() => syncStateFromServer())
      .catch(() => {});
  };

  // -------------------------------------------------------------
  // 5. RISK & ATTENDANCE ANALYTICS
  // -------------------------------------------------------------

  const getStudentAttendanceSummary = (studentId: string) => {
    const entries = state.attendance.filter((a) => a.studentId === studentId);
    if (entries.length === 0) {
      return { overallPercentage: 85, subjects: [] };
    }

    const totalAttended = entries.filter((e) => e.status === 'PRESENT').length;
    const overallPercentage = Math.round((totalAttended / entries.length) * 100);

    const subjectMap: Record<string, { total: number; attended: number }> = {};
    entries.forEach((e) => {
      if (!subjectMap[e.subjectId]) {
        subjectMap[e.subjectId] = { total: 0, attended: 0 };
      }
      subjectMap[e.subjectId].total += 1;
      if (e.status === 'PRESENT') {
        subjectMap[e.subjectId].attended += 1;
      }
    });

    const subjectSummaries = Object.entries(subjectMap).map(([subjectId, stats]) => {
      const subj = state.subjects.find((s) => s.id === subjectId);
      return {
        subjectId,
        code: subj?.code || subjectId,
        name: subj?.name || 'Subject',
        total: stats.total,
        attended: stats.attended,
        percentage: Math.round((stats.attended / stats.total) * 100),
      };
    });

    return { overallPercentage, subjects: subjectSummaries };
  };

  const getStudentRiskAnalysis = (studentId: string): RiskAnalysis => {
    const attSummary = getStudentAttendanceSummary(studentId);
    const marksList = state.iaMarks.filter((m) => m.studentId === studentId);

    let iaAvgPercent = 75;
    let trend: RiskAnalysis['trend'] = 'Stable';

    if (marksList.length > 0) {
      const totalIaPercent = marksList.reduce((acc, m) => {
        const max = (m.maxMarksPerIA || 30) + 20;
        return acc + (m.bestOfAverage / max) * 100;
      }, 0);
      iaAvgPercent = Math.round(totalIaPercent / marksList.length);

      let test1Sum = 0;
      let test2Sum = 0;
      marksList.forEach((m) => {
        test1Sum += m.ia1;
        test2Sum += m.ia2;
      });
      if (test2Sum > test1Sum + 2) trend = 'Improving';
      else if (test2Sum < test1Sum - 2) trend = 'Declining';
    }

    const reasons: string[] = [];
    const recommendations: string[] = [];
    let riskLevel: RiskAnalysis['riskLevel'] = 'GREEN';

    if (attSummary.overallPercentage < 65) {
      riskLevel = 'RED';
      reasons.push(`Attendance critical at ${attSummary.overallPercentage}% (minimum requirement is 75%).`);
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

    const openPlans = state.actionPlans.filter(
      (p) => p.studentId === studentId && (p.status === 'Pending' || p.status === 'In Progress')
    );
    if (openPlans.length > 0) {
      reasons.push(`${openPlans.length} active action plan(s) currently under follow-up.`);
    }

    if (riskLevel === 'RED') {
      recommendations.push('Schedule urgent face-to-face mentoring session within 48 hours.');
      recommendations.push('Generate parent communication regarding attendance shortage.');
      recommendations.push('Enroll student in department remedial tutorial classes.');
    } else if (riskLevel === 'YELLOW') {
      recommendations.push('Send attendance reminder notification to student.');
      recommendations.push('Review problem areas in IA 2 and schedule counseling session.');
      recommendations.push('Create targeted 2-week Action Plan with milestones.');
    } else {
      recommendations.push('Maintain consistent academic momentum and portfolio submissions.');
    }

    return {
      studentId,
      riskLevel,
      attendancePercentage: attSummary.overallPercentage,
      iaAverage: iaAvgPercent,
      trend,
      reasons: reasons.length > 0 ? reasons : ['Attendance and academic marks meet performance criteria.'],
      recommendations,
    };
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const resetAllDataToDefaults = () => {
    if (isDemoMode) {
      resetDemoSandbox();
      return;
    }
    logout();
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentRole: currentUser?.role || null,
        currentInstitution: state.institution,
        isDemoMode,
        departments: state.departments.length > 0 ? state.departments : STANDARD_COLLEGE_DEPARTMENTS,
        branches: state.branches.length > 0 ? state.branches : STANDARD_COLLEGE_BRANCHES,
        academicYears: state.academicYears,
        batches: state.batches.length > 0 ? state.batches : STANDARD_COLLEGE_BATCHES,
        sections: state.sections.length > 0 ? state.sections : STANDARD_COLLEGE_SECTIONS,
        subjects: state.subjects.length > 0 ? state.subjects : STANDARD_COLLEGE_SUBJECTS,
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

        changeOwnPassword,
        loginDemo,
        resetDemoSandbox,
        loginMentor,
        loginStudent,
        registerMentor,
        logout,

        addDepartment,
        updateDepartment,
        addBranch,
        addBatch,
        addSection,
        addSubject,

        updateMentor,
        deregisterFacultyMentor,

        addStudent,
        updateStudent,
        importAssignedStudentCredentials,

        sendCommunicationMessage,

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
