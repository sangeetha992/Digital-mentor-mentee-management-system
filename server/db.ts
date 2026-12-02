import fs from 'fs';
import path from 'path';
import { hashPassword } from './auth.ts';
import type { AllowedUserRole } from './auth.ts';

const DB_FILE = path.resolve('data/college_database.json');
const DEMO_DB_FILE = path.resolve('data/demo_database.json');

export interface DbInstitution {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface DbUser {
  id: string;
  loginId: string;
  passwordHash: string;
  name: string;
  email: string;
  phone?: string;
  role: AllowedUserRole | string;
  institutionId: string;
  institutionName: string;
  departmentId?: string;
  departmentName?: string;
  branchId?: string;
  designation?: string;
  active: boolean;
  emailVerified?: boolean;
  isDemo?: boolean;
  createdAt: string;
  passwordChangedAt?: string;
}

export interface DbMentor {
  id: string;
  userId: string;
  institutionId: string;
  institutionName: string;
  name: string;
  loginId: string;
  email: string;
  phone: string;
  departmentId: string;
  departmentName?: string;
  designation: string;
  maxMentees: number;
  active: boolean;
  allowAddStudents?: boolean;
  assignedClasses: {
    subjectId: string;
    branchId: string;
    batchId: string;
    sectionId: string;
    semester: number;
  }[];
}

export interface CollegeDatabase {
  institutions: DbInstitution[];
  users: DbUser[];
  departments: any[];
  branches: any[];
  academicYears: any[];
  batches: any[];
  sections: any[];
  subjects: any[];
  mentors: DbMentor[];
  students: any[];
  attendance: any[];
  iaMarks: any[];
  semesterMarks: any[];
  extraActivities: any[];
  mentoringSessions: any[];
  actionPlans: any[];
  communicationMessages: any[];
  auditLogs: any[];
  notifications: any[];
}

let inMemoryDb: CollegeDatabase | null = null;
let inMemoryDemoDb: CollegeDatabase | null = null;

export function normalizeInstitutionName(name: string): string {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

export function normalizeInstitutionSlug(name: string): string {
  return normalizeInstitutionName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function resolveOrCreateInstitution(
  db: CollegeDatabase,
  rawName: string
): DbInstitution {
  const cleanName = normalizeInstitutionName(rawName);
  const slug = normalizeInstitutionSlug(cleanName);

  const existing = db.institutions.find(
    (inst) => inst.slug === slug || inst.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    return existing;
  }

  const created: DbInstitution = {
    id: `inst-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name: cleanName,
    slug: slug || `inst-${Date.now()}`,
    createdAt: new Date().toISOString().split('T')[0],
  };
  db.institutions.push(created);
  return created;
}

function emptyDatabase(): CollegeDatabase {
  return {
    institutions: [],
    users: [],
    departments: [],
    branches: [],
    academicYears: [],
    batches: [],
    sections: [],
    subjects: [],
    mentors: [],
    students: [],
    attendance: [],
    iaMarks: [],
    semesterMarks: [],
    extraActivities: [],
    mentoringSessions: [],
    actionPlans: [],
    communicationMessages: [],
    auditLogs: [],
    notifications: [],
  };
}

function normalizeDatabaseShape(raw: Partial<CollegeDatabase>): CollegeDatabase {
  const base = emptyDatabase();
  return {
    ...base,
    ...raw,
    institutions: Array.isArray(raw.institutions) ? raw.institutions : [],
    users: Array.isArray(raw.users) ? raw.users : [],
    departments: Array.isArray(raw.departments) ? raw.departments : [],
    branches: Array.isArray(raw.branches) ? raw.branches : [],
    academicYears: Array.isArray(raw.academicYears) ? raw.academicYears : [],
    batches: Array.isArray(raw.batches) ? raw.batches : [],
    sections: Array.isArray(raw.sections) ? raw.sections : [],
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
    mentors: Array.isArray(raw.mentors) ? raw.mentors : [],
    students: Array.isArray(raw.students) ? raw.students : [],
    attendance: Array.isArray(raw.attendance) ? raw.attendance : [],
    iaMarks: Array.isArray(raw.iaMarks) ? raw.iaMarks : [],
    semesterMarks: Array.isArray(raw.semesterMarks) ? raw.semesterMarks : [],
    extraActivities: Array.isArray(raw.extraActivities) ? raw.extraActivities : [],
    mentoringSessions: Array.isArray(raw.mentoringSessions) ? raw.mentoringSessions : [],
    actionPlans: Array.isArray(raw.actionPlans) ? raw.actionPlans : [],
    communicationMessages: Array.isArray(raw.communicationMessages) ? raw.communicationMessages : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
  };
}

/**
 * Non-destructive additive migration for existing JSON databases.
 * Preserves all existing non-admin faculty, student, and academic records while adding
 * multi-institution scoping (`institutionId` & `institutionName`) if missing.
 */
function migrateDatabase(db: CollegeDatabase): boolean {
  let dirty = false;

  const hasLegacyRecordsWithoutInst =
    db.users.some((u) => (u.role === 'FACULTY_MENTOR' || u.role === 'STUDENT') && !u.institutionId) ||
    db.mentors.some((m) => !m.institutionId) ||
    db.students.some((s) => !s.institutionId);

  if (hasLegacyRecordsWithoutInst) {
    let legacyInst = db.institutions.find((i) => i.id === 'inst-legacy');
    if (!legacyInst) {
      legacyInst = {
        id: 'inst-legacy',
        name: 'Primary Institution',
        slug: 'primary-institution',
        createdAt: new Date().toISOString().split('T')[0],
      };
      db.institutions.unshift(legacyInst);
      dirty = true;
    }

    for (const u of db.users) {
      if ((u.role === 'FACULTY_MENTOR' || u.role === 'STUDENT') && !u.institutionId) {
        u.institutionId = legacyInst.id;
        u.institutionName = u.institutionName || legacyInst.name;
        dirty = true;
      }
    }

    for (const m of db.mentors) {
      if (!m.institutionId) {
        m.institutionId = legacyInst.id;
        m.institutionName = m.institutionName || legacyInst.name;
        dirty = true;
      }
    }

    for (const s of db.students) {
      if (!s.institutionId) {
        const mentor = db.mentors.find((m) => m.id === s.mentorId);
        s.institutionId = mentor?.institutionId || legacyInst.id;
        s.institutionName = mentor?.institutionName || s.institutionName || legacyInst.name;
        dirty = true;
      }
    }

    const studentInstMap = new Map(db.students.map((s) => [s.id, s.institutionId]));
    const attachStudentInst = (records: any[]) => {
      for (const rec of records) {
        if (!rec.institutionId && rec.studentId && studentInstMap.has(rec.studentId)) {
          rec.institutionId = studentInstMap.get(rec.studentId);
          dirty = true;
        }
      }
    };
    attachStudentInst(db.attendance);
    attachStudentInst(db.iaMarks);
    attachStudentInst(db.semesterMarks);
    attachStudentInst(db.extraActivities);
    attachStudentInst(db.mentoringSessions);
    attachStudentInst(db.actionPlans);

    const mentorInstMap = new Map(db.mentors.map((m) => [m.id, m.institutionId]));
    for (const msg of db.communicationMessages) {
      if (!msg.institutionId && msg.mentorId && mentorInstMap.has(msg.mentorId)) {
        msg.institutionId = mentorInstMap.get(msg.mentorId);
        dirty = true;
      }
    }
  }

  return dirty;
}

function seedDemoDatabase(): CollegeDatabase {
  const institutions: DbInstitution[] = [
    {
      id: 'inst-demo-rymec',
      name: 'RYMEC (Demo Sandbox)',
      slug: 'rymec-demo-sandbox',
      createdAt: '2026-01-01',
    },
  ];

  const departments = [
    { id: 'dept-ise', code: 'ISE', name: 'Information Science & Engineering (ISE)', active: true, createdAt: '2026-01-01' },
    { id: 'dept-cse', code: 'CSE', name: 'Computer Science & Engineering (CSE)', active: true, createdAt: '2026-01-01' },
    { id: 'dept-ece', code: 'ECE', name: 'Electronics & Communication Engineering (ECE)', active: true, createdAt: '2026-01-01' },
  ];
  const branches = [
    { id: 'br-ise', code: 'ISE', name: 'Information Science & Engineering', departmentId: 'dept-ise' },
    { id: 'br-cse', code: 'CSE', name: 'Computer Science & Engineering', departmentId: 'dept-cse' },
    { id: 'br-ece', code: 'ECE', name: 'Electronics & Communication Engineering', departmentId: 'dept-ece' },
  ];
  const batches = [
    { id: 'batch-2023', name: '2023–2027 (2nd / 3rd Year)', startYear: 2023, endYear: 2027, branchId: 'br-ise' },
    { id: 'batch-2024', name: '2024–2028 (1st / 2nd Year)', startYear: 2024, endYear: 2028, branchId: 'br-ise' },
  ];
  const sections = [
    { id: 'sec-a', name: 'Section A', batchId: 'batch-2023', semester: 4 },
    { id: 'sec-b', name: 'Section B', batchId: 'batch-2023', semester: 4 },
  ];
  const subjects = [
    { id: 'sub-dbms', code: '21IS41', name: 'Database Management Systems', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
    { id: 'sub-os', code: '21IS42', name: 'Operating Systems', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
    { id: 'sub-daa', code: '21IS43', name: 'Design & Analysis of Algorithms', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
    { id: 'sub-se', code: '21CS51', name: 'Software Engineering & Agile Methodology', semester: 5, branchId: 'br-cse', departmentId: 'dept-cse', credits: 3 },
  ];

  const demoFacultyPass = hashPassword('DemoFaculty@2026');
  const demoStudentPass = hashPassword('DemoStudent@2026');

  const users: DbUser[] = [
    {
      id: 'demo-user-mentor-1',
      loginId: 'demo_faculty',
      passwordHash: demoFacultyPass,
      name: 'Dr. Kavitha Rao (Demo)',
      email: 'kavitha.rao@rymec-sandbox.edu',
      phone: '+91 90000 00002',
      role: 'FACULTY_MENTOR',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      designation: 'Associate Professor',
      active: true,
      emailVerified: true,
      isDemo: true,
      createdAt: '2026-01-12',
    },
    {
      id: 'demo-user-stud-1',
      loginId: 'DEMO23IS001',
      passwordHash: demoStudentPass,
      name: 'Aarav Sharma (Demo)',
      email: 'aarav.sharma@rymec-sandbox.edu',
      phone: '+91 91111 00001',
      role: 'STUDENT',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      branchId: 'br-ise',
      active: true,
      isDemo: true,
      createdAt: '2026-01-15',
    },
    {
      id: 'demo-user-stud-2',
      loginId: 'DEMO23IS002',
      passwordHash: demoStudentPass,
      name: 'Diya Nair (Demo)',
      email: 'diya.nair@rymec-sandbox.edu',
      phone: '+91 91111 00002',
      role: 'STUDENT',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      branchId: 'br-ise',
      active: true,
      isDemo: true,
      createdAt: '2026-01-15',
    },
    {
      id: 'demo-user-stud-3',
      loginId: 'DEMO23IS003',
      passwordHash: demoStudentPass,
      name: 'Rohan Deshmukh (Demo)',
      email: 'rohan.d@rymec-sandbox.edu',
      phone: '+91 91111 00003',
      role: 'STUDENT',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      branchId: 'br-ise',
      active: true,
      isDemo: true,
      createdAt: '2026-01-15',
    },
  ];

  const mentors: DbMentor[] = [
    {
      id: 'demo-mentor-1',
      userId: 'demo-user-mentor-1',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      name: 'Dr. Kavitha Rao (Demo)',
      loginId: 'demo_faculty',
      email: 'kavitha.rao@rymec-sandbox.edu',
      phone: '+91 90000 00002',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      designation: 'Associate Professor',
      maxMentees: 25,
      active: true,
      allowAddStudents: true,
      assignedClasses: [
        { subjectId: 'sub-dbms', branchId: 'br-ise', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
      ],
    },
  ];

  const students = [
    {
      id: 'demo-stud-1',
      userId: 'demo-user-stud-1',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      usn: 'DEMO23IS001',
      name: 'Aarav Sharma (Demo)',
      email: 'aarav.sharma@rymec-sandbox.edu',
      phone: '+91 91111 00001',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      branchId: 'br-ise',
      batchId: 'batch-2023',
      sectionId: 'sec-a',
      semester: 4,
      mentorId: 'demo-mentor-1',
      active: true,
      parentName: 'Rajesh Sharma',
      parentPhone: '+91 98888 00001',
      admissionDate: '2023-09-01',
    },
    {
      id: 'demo-stud-2',
      userId: 'demo-user-stud-2',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      usn: 'DEMO23IS002',
      name: 'Diya Nair (Demo)',
      email: 'diya.nair@rymec-sandbox.edu',
      phone: '+91 91111 00002',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      branchId: 'br-ise',
      batchId: 'batch-2023',
      sectionId: 'sec-a',
      semester: 4,
      mentorId: 'demo-mentor-1',
      active: true,
      parentName: 'Suresh Nair',
      parentPhone: '+91 98888 00002',
      admissionDate: '2023-09-01',
    },
    {
      id: 'demo-stud-3',
      userId: 'demo-user-stud-3',
      institutionId: 'inst-demo-rymec',
      institutionName: 'RYMEC (Demo Sandbox)',
      usn: 'DEMO23IS003',
      name: 'Rohan Deshmukh (Demo)',
      email: 'rohan.d@rymec-sandbox.edu',
      phone: '+91 91111 00003',
      departmentId: 'dept-ise',
      departmentName: 'Information Science & Engineering (ISE)',
      branchId: 'br-ise',
      batchId: 'batch-2023',
      sectionId: 'sec-a',
      semester: 4,
      mentorId: 'demo-mentor-1',
      active: true,
      parentName: 'Vikram Deshmukh',
      parentPhone: '+91 98888 00003',
      admissionDate: '2023-09-01',
    },
  ];

  const attendance = [
    { id: 'demo-att-1', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', subjectId: 'sub-dbms', date: '2026-03-01', status: 'PRESENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-2', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', subjectId: 'sub-dbms', date: '2026-03-02', status: 'PRESENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-3', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', subjectId: 'sub-os', date: '2026-03-03', status: 'PRESENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-4', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-2', subjectId: 'sub-dbms', date: '2026-03-01', status: 'PRESENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-5', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-2', subjectId: 'sub-dbms', date: '2026-03-02', status: 'ABSENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-6', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-3', subjectId: 'sub-dbms', date: '2026-03-01', status: 'ABSENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-7', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-3', subjectId: 'sub-dbms', date: '2026-03-02', status: 'ABSENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
    { id: 'demo-att-8', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-3', subjectId: 'sub-os', date: '2026-03-03', status: 'PRESENT', markedByMentorId: 'demo-mentor-1', batchId: 'batch-2023', sectionId: 'sec-a', semester: 4 },
  ];

  const iaMarks = [
    { id: 'demo-ia-1', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', subjectId: 'sub-dbms', semester: 4, ia1: 27, ia2: 28, ia3: 26, assignment: 9, maxMarksPerIA: 30, bestOfAverage: 36.5, updatedAt: '2026-03-05', markedByMentorId: 'demo-mentor-1' },
    { id: 'demo-ia-2', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', subjectId: 'sub-os', semester: 4, ia1: 25, ia2: 26, ia3: 24, assignment: 8, maxMarksPerIA: 30, bestOfAverage: 33.5, updatedAt: '2026-03-05', markedByMentorId: 'demo-mentor-1' },
    { id: 'demo-ia-3', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-2', subjectId: 'sub-dbms', semester: 4, ia1: 22, ia2: 20, ia3: 21, assignment: 7, maxMarksPerIA: 30, bestOfAverage: 28.5, updatedAt: '2026-03-05', markedByMentorId: 'demo-mentor-1' },
    { id: 'demo-ia-4', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-3', subjectId: 'sub-dbms', semester: 4, ia1: 12, ia2: 14, ia3: 11, assignment: 5, maxMarksPerIA: 30, bestOfAverage: 18.0, updatedAt: '2026-03-05', markedByMentorId: 'demo-mentor-1' },
  ];

  const semesterMarks = [
    { id: 'demo-sem-1', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', semester: 3, subjectId: 'sub-dbms', internalMarks: 45, externalMarks: 42, totalMarks: 87, grade: 'A+', gradePoint: 9, credits: 4 },
    { id: 'demo-sem-2', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-1', semester: 3, subjectId: 'sub-os', internalMarks: 42, externalMarks: 39, totalMarks: 81, grade: 'A+', gradePoint: 9, credits: 4 },
    { id: 'demo-sem-3', institutionId: 'inst-demo-rymec', studentId: 'demo-stud-2', semester: 3, subjectId: 'sub-dbms', internalMarks: 38, externalMarks: 35, totalMarks: 73, grade: 'A', gradePoint: 8, credits: 4 },
  ];

  const mentoringSessions = [
    {
      id: 'demo-sess-1',
      institutionId: 'inst-demo-rymec',
      studentId: 'demo-stud-1',
      mentorId: 'demo-mentor-1',
      date: '2026-03-04',
      discussion: 'Reviewed Semester 4 IA progress and capstone project milestone plan.',
      problemsConcerns: 'Time management between lab internals and hackathon prep.',
      observation: 'Consistent attendance and strong DBMS performance.',
      advice: 'Prioritize Algorithms practice 1 hour daily before IA-3.',
      followUpDate: '2026-03-18',
      createdAt: '2026-03-04 11:15:00',
    },
    {
      id: 'demo-sess-2',
      institutionId: 'inst-demo-rymec',
      studentId: 'demo-stud-3',
      mentorId: 'demo-mentor-1',
      date: '2026-03-06',
      discussion: 'Academic warning check-in regarding missed DBMS lectures and low IA score.',
      problemsConcerns: 'Commute delays causing morning class absences.',
      observation: 'Needs structured remedial tutoring in Database Normalization.',
      advice: 'Attend remedial sessions on Tuesday & Thursday 4 PM.',
      followUpDate: '2026-03-13',
      createdAt: '2026-03-06 14:30:00',
    },
  ];

  const actionPlans = [
    {
      id: 'demo-plan-1',
      institutionId: 'inst-demo-rymec',
      studentId: 'demo-stud-3',
      mentorId: 'demo-mentor-1',
      problem: 'Attendance dropped below 75% in DBMS and IA average below threshold.',
      action: 'Attend mandatory remedial lab & maintain 100% attendance for next 3 weeks.',
      targetDate: '2026-03-31',
      status: 'In Progress',
      progressNotes: 'Student attended first remedial briefing.',
      createdAt: '2026-03-06',
      updatedAt: '2026-03-06',
    },
  ];

  return {
    institutions,
    users,
    departments,
    branches,
    academicYears: [{ id: 'ay-2526', year: '2025-2026', isCurrent: true }],
    batches,
    sections,
    subjects,
    mentors,
    students,
    attendance,
    iaMarks,
    semesterMarks,
    extraActivities: [
      {
        id: 'demo-act-1',
        institutionId: 'inst-demo-rymec',
        studentId: 'demo-stud-1',
        category: 'Hackathon',
        activityType: 'Technical',
        title: 'Smart Campus IoT Hackathon Finalist',
        organization: 'VTU Innovation Cell',
        issueDate: '2026-02-18',
        description: 'Built an energy-efficient classroom telemetry prototype.',
        proofUrl: '',
        proofFileName: 'certificate-demo.pdf',
        proofType: 'pdf',
        status: 'Approved',
        mentorRemarks: 'Verified certificate & technical report.',
        verifiedByMentorId: 'demo-mentor-1',
        submittedAt: '2026-02-20',
        verifiedAt: '2026-02-21',
      },
    ],
    mentoringSessions,
    actionPlans,
    communicationMessages: [
      {
        id: 'demo-msg-1',
        institutionId: 'inst-demo-rymec',
        mentorId: 'demo-mentor-1',
        senderId: 'demo-user-mentor-1',
        senderName: 'Dr. Kavitha Rao (Demo)',
        senderRole: 'FACULTY_MENTOR',
        type: 'PUBLIC',
        content: 'Welcome to the Demo Sandbox! All assigned mentees should review their IA-2 feedback before Friday.',
        timestamp: '2026-03-07 10:00',
      },
    ],
    auditLogs: [
      {
        id: 'demo-log-1',
        institutionId: 'inst-demo-rymec',
        userId: 'demo-user-mentor-1',
        userName: 'Dr. Kavitha Rao (Demo)',
        userRole: 'FACULTY_MENTOR',
        action: 'SANDBOX_INITIALIZED',
        module: 'Auth',
        recordId: 'demo-sandbox',
        recordName: 'Demo Sandbox Database',
        details: 'Initialized isolated 2-role evaluation sandbox database',
        timestamp: '2026-03-01 09:00:00',
      },
    ],
    notifications: [],
  };
}

export function getDb(isDemo = false): CollegeDatabase {
  if (isDemo) {
    if (inMemoryDemoDb) {
      return inMemoryDemoDb;
    }
    try {
      if (fs.existsSync(DEMO_DB_FILE)) {
        const data = fs.readFileSync(DEMO_DB_FILE, 'utf8');
        const parsed = normalizeDatabaseShape(JSON.parse(data));
        // If legacy demo DB still contains old MAIN_ADMIN seed, regenerate clean 2-role demo DB
        const hasObsoleteAdmin = parsed.users.some((u) => u.role === 'MAIN_ADMIN' || u.role === 'DEPT_ADMIN');
        if (!hasObsoleteAdmin && parsed.institutions.length > 0) {
          inMemoryDemoDb = parsed;
          return inMemoryDemoDb;
        }
      }
    } catch (err) {
      console.warn('Error reading demo database file, recreating demo seed:', err);
    }
    inMemoryDemoDb = seedDemoDatabase();
    saveDb(inMemoryDemoDb, true);
    return inMemoryDemoDb;
  }

  if (inMemoryDb) {
    if (migrateDatabase(inMemoryDb)) {
      saveDb(inMemoryDb, false);
    }
    return inMemoryDb;
  }

  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      inMemoryDb = normalizeDatabaseShape(JSON.parse(data));
      if (migrateDatabase(inMemoryDb)) {
        saveDb(inMemoryDb, false);
      }
      return inMemoryDb;
    }
  } catch (err) {
    console.warn('Error reading database file, initializing fresh store:', err);
  }

  inMemoryDb = emptyDatabase();
  saveDb(inMemoryDb, false);
  return inMemoryDb;
}

export function saveDb(db: CollegeDatabase, isDemo = false): void {
  const targetFile = isDemo ? DEMO_DB_FILE : DB_FILE;
  try {
    if (isDemo) {
      inMemoryDemoDb = db;
    } else {
      inMemoryDb = db;
    }
    const dir = path.dirname(targetFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(targetFile, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.error(`Failed to save ${isDemo ? 'demo ' : ''}database file:`, err);
  }
}

export function resetDemoDb(): CollegeDatabase {
  inMemoryDemoDb = seedDemoDatabase();
  saveDb(inMemoryDemoDb, true);
  return inMemoryDemoDb;
}
