import fs from 'fs';
import path from 'path';
import { hashPassword } from './auth';

const DB_FILE = path.resolve('data/college_database.json');

export interface DbUser {
  id: string;
  loginId: string;
  passwordHash: string;
  name: string;
  email: string;
  phone?: string;
  role: 'MAIN_ADMIN' | 'DEPT_ADMIN' | 'FACULTY_MENTOR' | 'STUDENT';
  departmentId?: string;
  branchId?: string;
  active: boolean;
  createdAt: string;
}

export interface DbMentor {
  id: string;
  userId: string;
  name: string;
  loginId: string;
  email: string;
  phone: string;
  departmentId: string;
  designation: string;
  maxMentees: number;
  active: boolean;
  allowAddStudents?: boolean; // Can this mentor add new students?
  assignedClasses: {
    subjectId: string;
    branchId: string;
    batchId: string;
    sectionId: string;
    semester: number;
  }[];
}

export interface CollegeDatabase {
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
  auditLogs: any[];
  notifications: any[];
}

let inMemoryDb: CollegeDatabase | null = null;

function seedInitialDatabase(): CollegeDatabase {
  // Purely manual system: only initialize root administrator credentials (RKN123)
  const defaultAdminPass = hashPassword('RKN123');

  const users: DbUser[] = [
    {
      id: 'user-mainadmin',
      loginId: 'mainadmin',
      passwordHash: defaultAdminPass,
      name: 'Main Administrator',
      email: 'admin.director@college.edu.in',
      role: 'MAIN_ADMIN',
      active: true,
      createdAt: '2026-01-01',
    },
  ];

  return {
    users,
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
    auditLogs: [],
    notifications: [],
  };
}

export function getDb(): CollegeDatabase {
  if (inMemoryDb) {
    return inMemoryDb;
  }

  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      inMemoryDb = JSON.parse(data);
      return inMemoryDb!;
    }
  } catch (err) {
    console.warn('Error reading database file, creating fresh seed:', err);
  }

  inMemoryDb = seedInitialDatabase();
  saveDb(inMemoryDb);
  return inMemoryDb;
}

export function saveDb(db: CollegeDatabase): void {
  try {
    inMemoryDb = db;
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save database file:', err);
  }
}
