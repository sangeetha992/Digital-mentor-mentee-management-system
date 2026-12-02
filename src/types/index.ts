export type UserRole = 'FACULTY_MENTOR' | 'STUDENT';

export type RiskLevel = 'GREEN' | 'YELLOW' | 'RED';
export type TrendStatus = 'Improving' | 'Stable' | 'Declining';

export interface Institution {
  id: string;
  name: string;
  slug: string;
  createdAt?: string;
}

export interface User {
  id: string;
  loginId: string; // USN for students, username for faculty
  name: string;
  email: string;
  role: UserRole;
  institutionId?: string;
  institutionName?: string;
  departmentId?: string;
  departmentName?: string;
  branchId?: string;
  designation?: string;
  phone?: string;
  avatar?: string;
  active: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface Department {
  id: string;
  institutionId?: string;
  code: string; // e.g. "ISE", "CSE", "ECE"
  name: string; // e.g. "Information Science & Engineering"
  active: boolean;
  headOfDepartment?: string;
  createdAt: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  departmentId: string;
}

export interface AcademicYear {
  id: string;
  year: string; // e.g. "2023-2024", "2024-2025"
  isCurrent: boolean;
}

export interface Batch {
  id: string;
  name: string; // e.g. "2023-2027", "2022-2026"
  startYear: number;
  endYear: number;
  branchId: string;
}

export interface Section {
  id: string;
  name: string; // e.g. "A", "B", "C"
  batchId: string;
  semester: number;
}

export interface Subject {
  id: string;
  institutionId?: string;
  code: string; // e.g. "21CS51", "21IS52"
  name: string;
  credits: number;
  semester: number;
  branchId: string;
  departmentId: string;
}

export interface Mentor {
  id: string;
  userId: string;
  institutionId?: string;
  institutionName?: string;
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

export interface Student {
  id: string;
  userId: string;
  institutionId?: string;
  institutionName?: string;
  usn: string; // Student Roll Number / USN
  name: string;
  email: string;
  phone: string;
  departmentId: string;
  departmentName?: string;
  branchId: string;
  batchId: string;
  sectionId: string;
  semester: number;
  mentorId?: string;
  active: boolean;
  parentName?: string;
  parentPhone?: string;
  admissionDate: string;
}

export interface AttendanceEntry {
  id: string;
  institutionId?: string;
  studentId: string;
  subjectId: string;
  subjectCode?: string;
  subjectName?: string;
  branchName?: string;
  batchName?: string;
  sectionName?: string;
  date: string; // YYYY-MM-DD
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  markedByMentorId: string;
  batchId: string;
  sectionId: string;
  semester: number;
}

export interface SubjectAttendanceSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  totalClasses: number;
  attendedClasses: number;
  percentage: number;
}

export interface IAMarksRecord {
  id: string;
  institutionId?: string;
  studentId: string;
  subjectId: string;
  semester: number;
  ia1: number; // Out of 30 or 50
  ia2: number;
  ia3: number;
  assignment: number;
  maxMarksPerIA: number;
  bestOfAverage: number;
  updatedAt: string;
  markedByMentorId: string;
}

export interface SemesterMarksRecord {
  id: string;
  institutionId?: string;
  studentId: string;
  semester: number;
  subjectId: string;
  internalMarks: number;
  externalMarks: number;
  totalMarks: number;
  grade: string;
  gradePoint: number;
  credits: number;
}

export interface SemesterSGPA {
  semester: number;
  sgpa: number;
  cgpa: number;
  totalCredits: number;
}

export type ExtraActivityCategory =
  | 'Sports'
  | 'Cultural Activities'
  | 'Technical Events'
  | 'Workshops'
  | 'Seminars'
  | 'Competitions'
  | 'Volunteering'
  | 'Other Activities'
  | 'Certification'
  | 'Hackathon'
  | 'Internship'
  | 'Online Course'
  | 'Paper Presentation'
  | 'Project'
  | 'Other';

export type ActivityType = 'Technical' | 'Non-Technical';

export interface ExtraActivity {
  id: string;
  institutionId?: string;
  studentId: string;
  category: ExtraActivityCategory;
  activityType?: ActivityType;
  eventDate?: string;
  dateOfParticipation?: string;
  eventCompetitionName?: string;
  title: string;
  organization: string;
  issueDate: string;
  description: string;
  proofUrl: string;
  proofFileName: string;
  proofType: 'pdf' | 'image';
  status: 'Pending' | 'Approved' | 'Rejected';
  mentorRemarks?: string;
  verifiedByMentorId?: string;
  submittedAt: string;
  verifiedAt?: string;
}

export interface CommunicationMessage {
  id: string;
  institutionId?: string;
  mentorId: string;
  studentId?: string;
  senderId: string;
  senderName: string;
  senderRole: 'FACULTY_MENTOR' | 'STUDENT';
  type: 'PUBLIC' | 'PRIVATE';
  content: string;
  timestamp: string;
}

export interface MentoringSession {
  id: string;
  institutionId?: string;
  studentId: string;
  mentorId: string;
  date: string;
  discussion: string;
  problemsConcerns: string;
  observation: string;
  advice: string;
  followUpDate: string;
  createdAt: string;
}

export type ActionPlanStatus = 'Pending' | 'In Progress' | 'Completed' | 'Closed';

export interface ActionPlan {
  id: string;
  institutionId?: string;
  studentId: string;
  mentorId: string;
  problem: string;
  action: string;
  targetDate: string;
  status: ActionPlanStatus;
  progressNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  institutionId?: string;
  institutionName?: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  module: 'Departments' | 'Mentors' | 'Students' | 'Attendance' | 'IA Marks' | 'Semester Marks' | 'Extra Activities' | 'Mentoring' | 'Action Plans' | 'Auth';
  recordId: string;
  recordName: string;
  details: string;
  previousValue?: string;
  newValue?: string;
  timestamp: string;
  departmentId?: string;
}

export interface NotificationItem {
  id: string;
  institutionId?: string;
  targetUserId?: string;
  targetRole?: UserRole;
  departmentId?: string;
  title: string;
  message: string;
  type: 'ALERT' | 'INFO' | 'SUCCESS' | 'WARNING';
  read: boolean;
  createdAt: string;
  link?: string;
}

export interface RiskAnalysis {
  studentId: string;
  riskLevel: RiskLevel;
  attendancePercentage: number;
  iaAverage: number;
  trend: TrendStatus;
  reasons: string[];
  recommendations: string[];
}

export interface PendingSyncItem {
  id: string;
  type: 'ATTENDANCE' | 'IA_MARKS' | 'EXTRA_ACTIVITY' | 'MENTORING_SESSION' | 'ACTION_PLAN';
  timestamp: string;
  payload: any;
  description: string;
  status: 'PENDING' | 'SYNCED' | 'FAILED';
  errorMessage?: string;
}

export const STANDARD_COLLEGE_DEPARTMENTS: Department[] = [
  { id: 'dept-ise', code: 'ISE', name: 'Information Science & Engineering (ISE)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-cse', code: 'CSE', name: 'Computer Science & Engineering (CSE)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-ece', code: 'ECE', name: 'Electronics & Communication Engineering (ECE)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-aiml', code: 'AIML', name: 'Artificial Intelligence & Machine Learning (AIML)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-aids', code: 'AIDS', name: 'Artificial Intelligence & Data Science (AIDS)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-csds', code: 'CSDS', name: 'Computer Science & Data Science (CSDS)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-civil', code: 'CIVIL', name: 'Civil Engineering (CIVIL)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-eee', code: 'EEE', name: 'Electrical & Electronics Engineering (EEE)', active: true, createdAt: '2026-01-01' },
  { id: 'dept-me', code: 'ME', name: 'Mechanical Engineering (ME)', active: true, createdAt: '2026-01-01' },
];

export const STANDARD_COLLEGE_BRANCHES: Branch[] = [
  { id: 'br-ise', code: 'ISE', name: 'Information Science & Engineering', departmentId: 'dept-ise' },
  { id: 'br-cse', code: 'CSE', name: 'Computer Science & Engineering', departmentId: 'dept-cse' },
  { id: 'br-ece', code: 'ECE', name: 'Electronics & Communication Engineering', departmentId: 'dept-ece' },
  { id: 'br-aiml', code: 'AIML', name: 'Artificial Intelligence & Machine Learning', departmentId: 'dept-aiml' },
  { id: 'br-aids', code: 'AIDS', name: 'Artificial Intelligence & Data Science', departmentId: 'dept-aids' },
  { id: 'br-csds', code: 'CSDS', name: 'Computer Science & Data Science', departmentId: 'dept-csds' },
  { id: 'br-civil', code: 'CIVIL', name: 'Civil Engineering', departmentId: 'dept-civil' },
  { id: 'br-eee', code: 'EEE', name: 'Electrical & Electronics Engineering', departmentId: 'dept-eee' },
  { id: 'br-me', code: 'ME', name: 'Mechanical Engineering', departmentId: 'dept-me' },
];

export const STANDARD_COLLEGE_BATCHES: Batch[] = [
  { id: 'batch-2024', name: '2024–2028 (1st / 2nd Year)', startYear: 2024, endYear: 2028, branchId: 'br-ise' },
  { id: 'batch-2023', name: '2023–2027 (2nd / 3rd Year)', startYear: 2023, endYear: 2027, branchId: 'br-ise' },
  { id: 'batch-2022', name: '2022–2026 (3rd / 4th Year)', startYear: 2022, endYear: 2026, branchId: 'br-ise' },
  { id: 'batch-2021', name: '2021–2025 (Final Year)', startYear: 2021, endYear: 2025, branchId: 'br-ise' },
  { id: 'batch-2025', name: '2025–2029 (Upcoming Batch)', startYear: 2025, endYear: 2029, branchId: 'br-ise' },
];

export const STANDARD_COLLEGE_SECTIONS: Section[] = [
  { id: 'sec-a', name: 'Section A', batchId: 'batch-2023', semester: 4 },
  { id: 'sec-b', name: 'Section B', batchId: 'batch-2023', semester: 4 },
  { id: 'sec-c', name: 'Section C', batchId: 'batch-2023', semester: 4 },
  { id: 'sec-d', name: 'Section D', batchId: 'batch-2023', semester: 4 },
];

export const STANDARD_COLLEGE_SUBJECTS: Subject[] = [
  { id: 'sub-dbms', code: '21CS41 / 21IS41', name: 'Database Management Systems', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
  { id: 'sub-os', code: '21CS42 / 21IS42', name: 'Operating Systems', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
  { id: 'sub-daa', code: '21CS43 / 21IS43', name: 'Design & Analysis of Algorithms', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
  { id: 'sub-mc', code: '21CS44 / 21EC44', name: 'Microcontrollers & Embedded Systems', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 3 },
  { id: 'sub-oops', code: '21CS45 / 21IS45', name: 'Object Oriented Programming with Java', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 3 },
  { id: 'sub-dsa', code: '21CS32 / 21IS32', name: 'Data Structures & Applications', semester: 3, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
  { id: 'sub-cn', code: '21CS52 / 21IS52', name: 'Computer Networks', semester: 5, branchId: 'br-ise', departmentId: 'dept-ise', credits: 4 },
  { id: 'sub-ai', code: '21AI51', name: 'Artificial Intelligence & Machine Learning', semester: 5, branchId: 'br-aiml', departmentId: 'dept-aiml', credits: 4 },
  { id: 'sub-se', code: '21CS51', name: 'Software Engineering & Agile Methodology', semester: 5, branchId: 'br-cse', departmentId: 'dept-cse', credits: 3 },
  { id: 'sub-cloud', code: '21IS61', name: 'Cloud Computing & Big Data', semester: 6, branchId: 'br-ise', departmentId: 'dept-ise', credits: 3 },
  { id: 'sub-web', code: '21IS62', name: 'Web Technology & Applications', semester: 6, branchId: 'br-ise', departmentId: 'dept-ise', credits: 3 },
  { id: 'sub-civil', code: '21CV42', name: 'Structural Analysis & Design', semester: 4, branchId: 'br-civil', departmentId: 'dept-civil', credits: 4 },
  { id: 'sub-dsp', code: '21EC52', name: 'Digital Signal Processing', semester: 5, branchId: 'br-ece', departmentId: 'dept-ece', credits: 4 },
  { id: 'sub-mentoring', code: '21MP41', name: 'Mentorship & Professional Development', semester: 4, branchId: 'br-ise', departmentId: 'dept-ise', credits: 1 },
];

export interface LoginDepartmentOption {
  code: string;
  name: string;
}

export const SPECIFIED_LOGIN_DEPARTMENTS: LoginDepartmentOption[] = [
  { code: 'ise', name: 'Information Science & Engineering (ISE)' },
  { code: 'cse', name: 'Computer Science & Engineering (CSE)' },
  { code: 'ece', name: 'Electronics & Communication Engineering (ECE)' },
  { code: 'aids', name: 'Artificial Intelligence & Data Science (AIDS)' },
  { code: 'csds', name: 'Computer Science & Data Science (CSDS)' },
  { code: 'csai', name: 'Computer Science & Artificial Intelligence (CSAI)' },
  { code: 'civil', name: 'Civil Engineering (CIVIL)' },
  { code: 'cybersecurity', name: 'Cyber Security' },
  { code: 'eee', name: 'Electrical & Electronics Engineering (EEE)' },
  { code: 'ds', name: 'Data Science (DS)' },
  { code: 'aiml', name: 'Artificial Intelligence & Machine Learning (AIML)' },
  { code: 'me', name: 'Mechanical Engineering (ME)' },
];