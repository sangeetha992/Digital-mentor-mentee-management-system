import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  AlertTriangle,
  TrendingUp,
  FileSpreadsheet,
  Plus,
  BookOpen,
  Users,
  Eye,
  FileText,
  ShieldAlert,
  Sparkles,
  ExternalLink,
  MessageSquare,
  ListTodo,
  Search,
  Filter,
  Edit,
  UserPlus,
  Compass,
  UserX,
  Trash2,
  Download,
  UploadCloud,
  Send,
  Lock,
  MessageCircle,
} from 'lucide-react';
import { SmartExcelModal } from '../../components/SmartExcelModal';
import { StudentPortfolioView } from '../../components/StudentPortfolioView';
import {
  Student,
  ExtraActivity,
  AttendanceEntry,
  STANDARD_COLLEGE_DEPARTMENTS,
  STANDARD_COLLEGE_BRANCHES,
  STANDARD_COLLEGE_BATCHES,
  STANDARD_COLLEGE_SECTIONS,
  STANDARD_COLLEGE_SUBJECTS,
} from '../../types';

export const MentorDashboard: React.FC = () => {
  const {
    currentUser,
    departments,
    branches,
    batches,
    sections,
    subjects,
    students,
    mentors,
    attendance,
    iaMarks,
    extraActivities,
    mentoringSessions,
    actionPlans,
    communicationMessages,
    sendCommunicationMessage,
    importAssignedStudentCredentials,
    recordDailyAttendance,
    importAttendanceCSV,
    saveIAMarks,
    importIAMarksCSV,
    verifyExtraActivity,
    createMentoringSession,
    createActionPlan,
    updateActionPlanStatus,
    getStudentRiskAnalysis,
    getStudentAttendanceSummary,
    addStudent,
    updateStudent,
    deregisterFacultyMentor,
  } = useApp();

  // Find mentor object for current user with safe fallback
  const currentMentor = mentors.find((m) => m.userId === currentUser?.id || m.loginId.toLowerCase() === currentUser?.loginId.toLowerCase()) || {
    id: `mentor-${currentUser?.id || 'new'}`,
    userId: currentUser?.id || 'user-mentor-default',
    name: currentUser?.name || 'Faculty Mentor',
    loginId: currentUser?.loginId || 'mentor',
    email: currentUser?.email || 'mentor@college.edu.in',
    phone: currentUser?.phone || '',
    departmentId: currentUser?.departmentId || 'dept-ise',
    designation: 'Faculty Mentor',
    maxMentees: 10,
    active: true,
    allowAddStudents: true,
    assignedClasses: [],
  };
  const myMentees = students.filter((s) => {
    if (!s.mentorId) return false;
    const mId = s.mentorId.toLowerCase();
    const cId = currentMentor.id.toLowerCase();
    const cUserId = currentMentor.userId ? currentMentor.userId.toLowerCase() : '';
    const cLoginId = currentMentor.loginId ? currentMentor.loginId.toLowerCase() : '';
    return mId === cId || (Boolean(cUserId) && mId === cUserId) || (Boolean(cLoginId) && mId === cLoginId);
  });
  const myClasses = currentMentor.assignedClasses || [];

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<
    'DASHBOARD' | 'DAILY_ATTENDANCE' | 'IA_MARKS' | 'MY_MENTEES' | 'VERIFICATIONS' | 'MENTORING' | 'ACTION_PLANS' | 'COMMUNICATION'
  >('DASHBOARD');

  // Voluntary Deregistration Modal state
  const [showDeregisterModal, setShowDeregisterModal] = useState(false);
  const [isDeregistering, setIsDeregistering] = useState(false);
  const [deregisterError, setDeregisterError] = useState('');

  // Mentee Credentials Excel/CSV upload modal state
  const [showUploadCredsModal, setShowUploadCredsModal] = useState(false);
  const [credsCsvInput, setCredsCsvInput] = useState('');
  const [credsImportSuccess, setCredsImportSuccess] = useState('');
  const [credsImportErrors, setCredsImportErrors] = useState<string[]>([]);
  const [isImportingCreds, setIsImportingCreds] = useState(false);

  // Communication System State
  const [commMode, setCommMode] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [selectedPrivateMenteeId, setSelectedPrivateMenteeId] = useState<string>(myMentees[0]?.id || '');
  const [publicBroadcastText, setPublicBroadcastText] = useState('');
  const [privateMessageText, setPrivateMessageText] = useState('');

  // Verifications Status Filter ('ALL' | 'Pending' | 'Approved' | 'Rejected')
  const [verifStatusFilter, setVerifStatusFilter] = useState<'ALL' | 'Pending' | 'Approved' | 'Rejected'>('ALL');

  // Modals
  const [showAttExcelModal, setShowAttExcelModal] = useState(false);
  const [showIAMarksExcelModal, setShowIAMarksExcelModal] = useState(false);
  const [selectedStudentForPortfolio, setSelectedStudentForPortfolio] = useState<Student | null>(null);
  const [selectedActivityForReview, setSelectedActivityForReview] = useState<ExtraActivity | null>(null);
  const [mentorRemarksInput, setMentorRemarksInput] = useState('');

  const effectiveBranches = (branches && branches.length > 0) ? branches : STANDARD_COLLEGE_BRANCHES;
  const effectiveBatches = (batches && batches.length > 0) ? batches : STANDARD_COLLEGE_BATCHES;
  const effectiveSections = (sections && sections.length > 0) ? sections : STANDARD_COLLEGE_SECTIONS;
  const effectiveSubjects = (subjects && subjects.length > 0) ? subjects : STANDARD_COLLEGE_SUBJECTS;

  // Daily Attendance selection (Section 14) - Session & Edit Mode
  const [attInputMode, setAttInputMode] = useState<'MANUAL' | 'PRESET'>('MANUAL');
  const [attScope, setAttScope] = useState<'MY_MENTEES' | 'FILTERED'>('MY_MENTEES');
  const [attBranch, setAttBranch] = useState('ALL');
  const [attBatch, setAttBatch] = useState('ALL');
  const [attSemester, setAttSemester] = useState(4);
  const [attSection, setAttSection] = useState('ALL');
  const [attSubject, setAttSubject] = useState(effectiveSubjects[0]?.id || 'sub-dbms');

  // Active state fields for Branch, Batch, Semester, Section, Subject Code, Subject Name, Date
  const [attBranchCustom, setAttBranchCustom] = useState('Information Science & Engineering (ISE)');
  const [attBatchCustom, setAttBatchCustom] = useState('2024–2028');
  const [attSemesterCustom, setAttSemesterCustom] = useState<number | string>(2);
  const [attSectionCustom, setAttSectionCustom] = useState('Section B');
  const [attSubjectCodeCustom, setAttSubjectCodeCustom] = useState('21CS32 / 21IS32');
  const [attSubjectNameCustom, setAttSubjectNameCustom] = useState('Data Structures & Applications');
  const [attDateCustom, setAttDateCustom] = useState(() => new Date().toISOString().split('T')[0]);

  // Dynamic session student additions (allows adding students directly to the class session)
  const [customSessionStudents, setCustomSessionStudents] = useState<Student[]>([]);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [manualStudentUsn, setManualStudentUsn] = useState('');
  const [manualStudentName, setManualStudentName] = useState('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  // Students in selected class roster (combines matching students and any manually added session students)
  const classStudents = useMemo(() => {
    let baseList: Student[] = [];
    if (attScope === 'MY_MENTEES') {
      baseList = myMentees;
    } else {
      baseList = students.filter((s) => {
        // Branch filter
        if (attBranch !== 'ALL') {
          const b = attBranch.toLowerCase();
          const studB = (s.branchId || '').toLowerCase();
          const studD = (s.departmentId || '').toLowerCase();
          const match =
            s.branchId === attBranch ||
            s.departmentId === attBranch ||
            studB.includes(b.replace('br-', '')) ||
            studD.includes(b.replace('br-', ''));
          if (!match) return false;
        }
        // Batch filter
        if (attBatch !== 'ALL') {
          const b = attBatch.toLowerCase();
          const studB = (s.batchId || '').toLowerCase();
          const yearMatch = b.match(/\d{4}/)?.[0];
          if (yearMatch && !studB.includes(yearMatch)) return false;
          if (!yearMatch && s.batchId !== attBatch) return false;
        }
        // Semester filter
        if (attSemester !== 0 && s.semester !== attSemester) {
          return false;
        }
        // Section filter
        if (attSection !== 'ALL') {
          const secLetter = attSection.replace('sec-', '').toLowerCase();
          const studSec = (s.sectionId || '').toLowerCase();
          if (!studSec.includes(secLetter)) return false;
        }
        return true;
      });

      // If strict filter matched 0 students, fallback to myMentees or all students so attendance is never blocked
      if (baseList.length === 0) {
        baseList = myMentees.length > 0 ? myMentees : students;
      }
    }

    // Merge manually added students to this session
    const list = [...baseList];
    customSessionStudents.forEach((cs) => {
      if (!list.some((existing) => existing.id === cs.id || existing.usn.toLowerCase() === cs.usn.toLowerCase())) {
        list.push(cs);
      }
    });

    return list;
  }, [attScope, myMentees, students, attBranch, attBatch, attSemester, attSection, customSessionStudents]);

  // Attendance state map for the class session
  const [attendanceSheet, setAttendanceSheet] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'LATE'>>({});
  const [attSavedFeedback, setAttSavedFeedback] = useState(false);

  // Initialize attendance sheet
  const getInitialStatus = (studId: string) => attendanceSheet[studId] || 'PRESENT';

  const handleMarkStatus = (studId: string, status: 'PRESENT' | 'ABSENT' | 'LATE') => {
    setAttendanceSheet((prev) => ({ ...prev, [studId]: status }));
  };

  const handleMarkAllPresent = () => {
    const updated: Record<string, 'PRESENT' | 'ABSENT' | 'LATE'> = {};
    classStudents.forEach((s) => {
      updated[s.id] = 'PRESENT';
    });
    setAttendanceSheet(updated);
  };

  const handleMarkAllAbsent = () => {
    const updated: Record<string, 'PRESENT' | 'ABSENT' | 'LATE'> = {};
    classStudents.forEach((s) => {
      updated[s.id] = 'ABSENT';
    });
    setAttendanceSheet(updated);
  };

  // Add a student manually to this session by USN and Name
  const handleAddManualStudentToSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualStudentUsn.trim() || !manualStudentName.trim()) return;
    const cleanUsn = manualStudentUsn.trim().toUpperCase();

    let existingStud = students.find((s) => s.usn.toLowerCase() === cleanUsn.toLowerCase());
    if (!existingStud) {
      addStudent({
        usn: cleanUsn,
        name: manualStudentName.trim(),
        email: `${cleanUsn.toLowerCase()}@college.edu.in`,
        phone: '',
        departmentId: currentMentor.departmentId || 'dept-ise',
        branchId: 'br-ise',
        batchId: attBatchCustom || 'batch-2023',
        sectionId: attSectionCustom || 'sec-a',
        semester: Number(attSemesterCustom) || 4,
        mentorId: myMentees.length < 10 ? currentMentor.id : undefined,
      });
      existingStud = {
        id: `stud-man-${Date.now().toString().slice(-4)}`,
        userId: `user-${cleanUsn.toLowerCase()}`,
        usn: cleanUsn,
        name: manualStudentName.trim(),
        email: `${cleanUsn.toLowerCase()}@college.edu.in`,
        phone: '',
        departmentId: currentMentor.departmentId || 'dept-ise',
        branchId: 'br-ise',
        batchId: attBatchCustom || 'batch-2023',
        sectionId: attSectionCustom || 'sec-a',
        semester: Number(attSemesterCustom) || 4,
        mentorId: myMentees.length < 10 ? currentMentor.id : '',
        active: true,
        admissionDate: new Date().toISOString().split('T')[0],
      };
    }

    setCustomSessionStudents((prev) => [...prev, existingStud!]);
    setAttendanceSheet((prev) => ({ ...prev, [existingStud!.id]: 'PRESENT' }));
    setManualStudentUsn('');
    setManualStudentName('');
    setShowAddStudentModal(false);
  };

  // Submit attendance: Records Branch, Batch, Semester, Section, Subject Code, Subject Name, Date, and all student statuses
  const handleSubmitDailyAttendance = () => {
    if (classStudents.length === 0) {
      alert('Please add or select at least one student in the roster before submitting attendance.');
      return;
    }

    const entries = classStudents.map((s) => ({
      studentId: s.id,
      status: attendanceSheet[s.id] || 'PRESENT',
    }));

    const matchedSub = subjects.find(
      (sub) => sub.code.toLowerCase() === attSubjectCodeCustom.toLowerCase() || sub.id === attSubject
    );
    const resolvedSubjectId = matchedSub?.id || `sub-${attSubjectCodeCustom.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'custom'}`;

    recordDailyAttendance({
      branchId: attBranch !== 'ALL' ? attBranch : (currentMentor.departmentId || 'br-ise'),
      batchId: attBatch !== 'ALL' ? attBatch : 'batch-2023',
      sectionId: attSection !== 'ALL' ? attSection : 'sec-a',
      semester: Number(attSemesterCustom) || 4,
      subjectId: resolvedSubjectId,
      date: attDateCustom,
      branchName: attBranchCustom,
      batchName: attBatchCustom,
      sectionName: attSectionCustom,
      subjectCode: attSubjectCodeCustom,
      subjectName: attSubjectNameCustom,
      entries,
    });

    setAttSavedFeedback(true);
    setEditingSessionId(null);
    setTimeout(() => setAttSavedFeedback(false), 5000);
  };

  // Past Attendance Sessions grouped for Edit & Re-submit
  const recordedAttendanceSessions = useMemo(() => {
    const map = new Map<string, { date: string; subjectCode: string; subjectName: string; branchName: string; batchName: string; semester: number; sectionName: string; entries: AttendanceEntry[] }>();
    attendance.forEach((a) => {
      const key = `${a.date}_${a.subjectCode || a.subjectId}`;
      if (!map.has(key)) {
        const sub = subjects.find((s) => s.id === a.subjectId);
        map.set(key, {
          date: a.date,
          subjectCode: a.subjectCode || sub?.code || a.subjectId,
          subjectName: a.subjectName || sub?.name || 'Academic Class',
          branchName: a.branchName || 'ISE',
          batchName: a.batchName || '2023–2027',
          semester: a.semester || 4,
          sectionName: a.sectionName || 'Sec A',
          entries: [],
        });
      }
      map.get(key)!.entries.push(a);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, subjects]);

  // Load a past attendance session into the form for editing & re-submitting
  const handleEditPastSession = (session: {
    date: string;
    subjectCode: string;
    subjectName: string;
    branchName: string;
    batchName: string;
    semester: number;
    sectionName: string;
    entries: AttendanceEntry[];
  }) => {
    setAttDateCustom(session.date);
    setAttSubjectCodeCustom(session.subjectCode);
    setAttSubjectNameCustom(session.subjectName);
    setAttBranchCustom(session.branchName);
    setAttBatchCustom(session.batchName);
    setAttSemesterCustom(session.semester);
    setAttSectionCustom(session.sectionName);
    setAttInputMode('MANUAL');
    setEditingSessionId(`${session.date}_${session.subjectCode}`);

    const newSheet: Record<string, 'PRESENT' | 'ABSENT' | 'LATE'> = {};
    session.entries.forEach((entry: AttendanceEntry) => {
      newSheet[entry.studentId] = entry.status;
    });
    setAttendanceSheet(newSheet);

    window.scrollTo({ top: 320, behavior: 'smooth' });
  };

  // IA Marks State (Section 16)
  const [iaSubject, setIaSubject] = useState(effectiveSubjects[0]?.id || 'sub-dbms');
  const [iaStudSelect, setIaStudSelect] = useState(myMentees[0]?.id || students[0]?.id || '');
  const [ia1Score, setIa1Score] = useState<number>(25);
  const [ia2Score, setIa2Score] = useState<number>(26);
  const [ia3Score, setIa3Score] = useState<number>(28);
  const [iaAssignmentScore, setIaAssignmentScore] = useState<number>(18);
  const [iaSavedFeedback, setIaSavedFeedback] = useState(false);

  const handleSaveIAMarks = (e: React.FormEvent) => {
    e.preventDefault();
    if (!iaStudSelect.trim() || !iaSubject.trim()) return;

    const matchedStud = students.find(
      (s) =>
        s.id === iaStudSelect.trim() ||
        s.usn.toLowerCase() === iaStudSelect.trim().toLowerCase() ||
        s.name.toLowerCase().includes(iaStudSelect.trim().toLowerCase())
    );
    const resolvedStudentId = matchedStud?.id || iaStudSelect.trim();

    const matchedSub = subjects.find(
      (sub) =>
        sub.id === iaSubject.trim() ||
        sub.code.toLowerCase() === iaSubject.trim().toLowerCase() ||
        sub.name.toLowerCase().includes(iaSubject.trim().toLowerCase())
    );
    const resolvedSubjectId = matchedSub?.id || iaSubject.trim();

    saveIAMarks({
      studentId: resolvedStudentId,
      subjectId: resolvedSubjectId,
      semester: matchedStud?.semester || 4,
      ia1: Number(ia1Score) || 0,
      ia2: Number(ia2Score) || 0,
      ia3: Number(ia3Score) || 0,
      assignment: Number(iaAssignmentScore) || 0,
      maxMarksPerIA: 30,
      markedByMentorId: currentMentor.id,
    });

    setIaSavedFeedback(true);
    setTimeout(() => setIaSavedFeedback(false), 3000);
  };

  // Mentoring Session modal
  const [showAddSessionModal, setShowAddSessionModal] = useState(false);
  const [sessionStudentId, setSessionStudentId] = useState(myMentees[0]?.id || '');
  const [sessionDiscussion, setSessionDiscussion] = useState('');
  const [sessionProblems, setSessionProblems] = useState('');
  const [sessionObservation, setSessionObservation] = useState('');
  const [sessionAdvice, setSessionAdvice] = useState('');
  const [sessionFollowUp, setSessionFollowUp] = useState(
    () => new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
  );

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionStudentId.trim() || !sessionDiscussion.trim()) return;

    const matched = students.find(
      (s) =>
        s.id === sessionStudentId.trim() ||
        s.usn.toLowerCase() === sessionStudentId.trim().toLowerCase() ||
        s.name.toLowerCase().includes(sessionStudentId.trim().toLowerCase())
    );
    const resolvedStudentId = matched?.id || sessionStudentId.trim();

    createMentoringSession({
      studentId: resolvedStudentId,
      mentorId: currentMentor.id,
      date: new Date().toISOString().split('T')[0],
      discussion: sessionDiscussion.trim(),
      problemsConcerns: sessionProblems.trim(),
      observation: sessionObservation.trim(),
      advice: sessionAdvice.trim(),
      followUpDate: sessionFollowUp,
    });

    setSessionDiscussion('');
    setSessionProblems('');
    setSessionObservation('');
    setSessionAdvice('');
    setShowAddSessionModal(false);
  };

  // Action Plan modal
  const [showAddPlanModal, setShowAddPlanModal] = useState(false);
  const [planStudentId, setPlanStudentId] = useState(myMentees[0]?.id || '');
  const [planProblem, setPlanProblem] = useState('');
  const [planAction, setPlanAction] = useState('');
  const [planTargetDate, setPlanTargetDate] = useState(
    () => new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0]
  );

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planStudentId.trim() || !planProblem.trim() || !planAction.trim()) return;

    const matched = students.find(
      (s) =>
        s.id === planStudentId.trim() ||
        s.usn.toLowerCase() === planStudentId.trim().toLowerCase() ||
        s.name.toLowerCase().includes(planStudentId.trim().toLowerCase())
    );
    const resolvedStudentId = matched?.id || planStudentId.trim();

    createActionPlan({
      studentId: resolvedStudentId,
      mentorId: currentMentor.id,
      problem: planProblem.trim(),
      action: planAction.trim(),
      targetDate: planTargetDate,
      status: 'In Progress',
      progressNotes: 'Action plan initiated by faculty mentor.',
    });

    setPlanProblem('');
    setPlanAction('');
    setShowAddPlanModal(false);
  };

  // Pending activities submitted by my mentees (Section 20 & 21)
  const myMenteePendingActivities = extraActivities.filter((a) => {
    const isMentee = myMentees.some((m) => m.id === a.studentId);
    return isMentee && a.status === 'Pending';
  });

  // Mentee Management Search & Modals
  const [menteeSearch, setMenteeSearch] = useState('');
  const [menteeRiskFilter, setMenteeRiskFilter] = useState('ALL');

  // Add Mentee Modal state
  const [showAddMenteeModal, setShowAddMenteeModal] = useState(false);
  const [newMenteeUsn, setNewMenteeUsn] = useState('');
  const [newMenteeName, setNewMenteeName] = useState('');
  const [newMenteeEmail, setNewMenteeEmail] = useState('');
  const [newMenteePhone, setNewMenteePhone] = useState('');
  const [newMenteeSemester, setNewMenteeSemester] = useState(4);
  const [newMenteeSection, setNewMenteeSection] = useState('A');
  const [newMenteeBatch, setNewMenteeBatch] = useState('2023–2027');
  const [newMenteeParent, setNewMenteeParent] = useState('');
  const [newMenteeParentPhone, setNewMenteeParentPhone] = useState('');

  // Edit Mentee Modal state
  const [showEditMenteeModal, setShowEditMenteeModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSemester, setEditSemester] = useState(4);
  const [editSection, setEditSection] = useState('A');
  const [editBatch, setEditBatch] = useState('2023–2027');
  const [editParentName, setEditParentName] = useState('');
  const [editParentPhone, setEditParentPhone] = useState('');
  const [editActive, setEditActive] = useState(true);

  const handleOpenEditStudent = (stud: Student) => {
    setEditingStudent(stud);
    setEditName(stud.name);
    setEditEmail(stud.email);
    setEditPhone(stud.phone);
    setEditSemester(stud.semester);
    setEditSection(stud.sectionId.includes('b') ? 'B' : 'A');
    setEditBatch(stud.batchId || '2023–2027');
    setEditParentName(stud.parentName || '');
    setEditParentPhone(stud.parentPhone || '');
    setEditActive(stud.active);
    setShowEditMenteeModal(true);
  };

  const handleSaveEditStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    updateStudent(editingStudent.id, {
      name: editName.trim(),
      email: editEmail.trim(),
      phone: editPhone.trim(),
      semester: Number(editSemester),
      sectionId: `sec-${currentMentor.departmentId.replace('dept-', '')}-${editSection.toLowerCase()}`,
      parentName: editParentName.trim(),
      parentPhone: editParentPhone.trim(),
      active: editActive,
    });
    setShowEditMenteeModal(false);
    setEditingStudent(null);
  };

  const handleAddMenteeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMenteeUsn || !newMenteeName) return;
    if (myMentees.length >= 10) {
      alert('Cannot add student: Maximum limit of 10 students under 1 mentor has been reached.');
      return;
    }
    addStudent({
      usn: newMenteeUsn.trim().toUpperCase(),
      name: newMenteeName.trim(),
      email: newMenteeEmail.trim() || `${newMenteeUsn.toLowerCase()}@college.edu.in`,
      phone: newMenteePhone.trim() || '+91 81050 00000',
      departmentId: currentMentor.departmentId,
      branchId: 'br-ise',
      batchId: `batch-${newMenteeBatch.replace(/[^0-9]/g, '').slice(0, 4)}`,
      sectionId: `sec-${currentMentor.departmentId.replace('dept-', '')}-${newMenteeSection.toLowerCase()}`,
      semester: Number(newMenteeSemester),
      mentorId: currentMentor.id,
      parentName: newMenteeParent.trim(),
      parentPhone: newMenteeParentPhone.trim(),
    });
    setNewMenteeUsn('');
    setNewMenteeName('');
    setNewMenteeEmail('');
    setNewMenteePhone('');
    setShowAddMenteeModal(false);
  };

  // Export dynamically generated CSV of assigned student credentials
  const handleExportMenteeCredentialsCSV = () => {
    if (myMentees.length === 0) {
      alert('No assigned mentees found to export.');
      return;
    }
    const headers = ['Student Name', 'USN (Login ID)', 'Branch', 'Semester', 'Assigned Mentor', 'Account Status'];
    const rows = myMentees.map((s) => [
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.usn}"`,
      `"${s.departmentId || 'ISE'}"`,
      s.semester,
      `"${currentMentor.name.replace(/"/g, '""')}"`,
      `"${s.active ? 'Active' : 'Inactive'}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${currentMentor.loginId}_assigned_students.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download Sample CSV template for credentials upload
  const handleDownloadCredentialsTemplate = () => {
    const template = `Student Name,USN,Branch,Semester,Login Password
Aakash Sharma,1MS23IS001,ISE,4,Pass@2026
Bhavya Patel,1MS23IS002,ISE,4,Pass@2026
Chetan Gowda,1MS23IS003,ISE,4,Pass@2026`;
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'student_credentials_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Process and import uploaded/pasted student credentials
  const handleImportCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredsImportErrors([]);
    setCredsImportSuccess('');

    if (!credsCsvInput.trim()) {
      setCredsImportErrors(['Please provide CSV data containing student credentials.']);
      return;
    }

    setIsImportingCreds(true);
    try {
      const lines = credsCsvInput.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
      if (lines.length < 2) {
        setCredsImportErrors(['CSV must contain a header row and at least one student data row.']);
        setIsImportingCreds(false);
        return;
      }

      const headerTokens = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
      const nameIdx = headerTokens.findIndex((h) => h.includes('name') || h.includes('student'));
      const usnIdx = headerTokens.findIndex((h) => h.includes('usn') || h.includes('id') || h.includes('roll'));
      const branchIdx = headerTokens.findIndex((h) => h.includes('branch') || h.includes('dept'));
      const semIdx = headerTokens.findIndex((h) => h.includes('sem'));
      const passIdx = headerTokens.findIndex((h) => h.includes('pass') || h.includes('pwd'));

      if (nameIdx === -1 || usnIdx === -1) {
        setCredsImportErrors(['Header row must include columns for Student Name and USN.']);
        setIsImportingCreds(false);
        return;
      }

      const parsedRecords: {
        name: string;
        usn: string;
        branch?: string;
        semester?: number;
        password?: string;
      }[] = [];

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(',').map((cell) => cell.trim().replace(/^["']|["']$/g, ''));
        const name = row[nameIdx] || '';
        const usn = (row[usnIdx] || '').toUpperCase();
        const branch = branchIdx !== -1 ? row[branchIdx] : 'ISE';
        const semester = semIdx !== -1 ? Number(row[semIdx]) || 4 : 4;
        const password = passIdx !== -1 ? row[passIdx] : '';

        if (name && usn) {
          parsedRecords.push({
            name,
            usn,
            branch,
            semester,
            password: password || undefined,
          });
        }
      }

      if (parsedRecords.length === 0) {
        setCredsImportErrors(['No valid student records found in the provided CSV lines.']);
        setIsImportingCreds(false);
        return;
      }

      const result = await importAssignedStudentCredentials(currentMentor.id, parsedRecords);
      if (result.errors.length > 0 && result.imported === 0) {
        setCredsImportErrors(result.errors);
      } else {
        let msg = `Successfully registered and linked ${result.imported} student scholar(s) to ${currentMentor.name}.`;
        if (result.errors.length > 0) {
          msg += ` (${result.errors.join('; ')})`;
        }
        setCredsImportSuccess(msg);
        setCredsCsvInput('');
        setTimeout(() => {
          setShowUploadCredsModal(false);
          setCredsImportSuccess('');
          setCredsImportErrors([]);
        }, 2200);
      }
    } finally {
      setIsImportingCreds(false);
    }
  };

  // Communication Handlers
  const handleSendPublicBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicBroadcastText.trim()) return;

    sendCommunicationMessage({
      mentorId: currentMentor.id,
      senderId: currentMentor.id,
      senderName: currentMentor.name,
      senderRole: 'FACULTY_MENTOR',
      type: 'PUBLIC',
      content: publicBroadcastText.trim(),
    });

    setPublicBroadcastText('');
  };

  const handleSendPrivateMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!privateMessageText.trim() || !selectedPrivateMenteeId) return;

    sendCommunicationMessage({
      mentorId: currentMentor.id,
      studentId: selectedPrivateMenteeId,
      senderId: currentMentor.id,
      senderName: currentMentor.name,
      senderRole: 'FACULTY_MENTOR',
      type: 'PRIVATE',
      content: privateMessageText.trim(),
    });

    setPrivateMessageText('');
  };

  // Filtered assigned mentees
  const filteredMentees = myMentees.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(menteeSearch.toLowerCase()) ||
      s.usn.toLowerCase().includes(menteeSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(menteeSearch.toLowerCase());
    const analysis = getStudentRiskAnalysis(s.id);
    const matchesRisk = menteeRiskFilter === 'ALL' || analysis.riskLevel === menteeRiskFilter;
    return matchesSearch && matchesRisk;
  });

  // Filtered Activities for Mentor Verification
  const myMenteeAllActivities = extraActivities.filter((a) => myMentees.some((m) => m.id === a.studentId));
  const myMenteeVerifiedActivities = myMenteeAllActivities.filter((a) => a.status === 'Approved');
  const myMenteeRejectedActivities = myMenteeAllActivities.filter((a) => a.status === 'Rejected');

  const filteredReviewActivities = myMenteeAllActivities.filter((a) => {
    if (verifStatusFilter === 'ALL') return true;
    return a.status === verifStatusFilter;
  });

  // Filtered messages
  const publicMessages = communicationMessages.filter((m) => m.mentorId === currentMentor.id && m.type === 'PUBLIC');
  const privateMessages = communicationMessages.filter(
    (m) => m.mentorId === currentMentor.id && m.type === 'PRIVATE' && m.studentId === selectedPrivateMenteeId
  );
  const activePrivateStudent = myMentees.find((m) => m.id === selectedPrivateMenteeId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Faculty & Mentor Portal</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Faculty: {currentMentor.name} ({currentMentor.designation}) • {myMentees.length} Assigned Mentees
          </p>
        </div>

        {/* Tab navigation */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold flex-wrap">
          <button
            onClick={() => setActiveTab('DASHBOARD')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'DASHBOARD' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('DAILY_ATTENDANCE')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'DAILY_ATTENDANCE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily Attendance
          </button>
          <button
            onClick={() => setActiveTab('IA_MARKS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'IA_MARKS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            IA Marks Entry
          </button>
          <button
            onClick={() => setActiveTab('MY_MENTEES')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'MY_MENTEES' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Mentees ({myMentees.length})
          </button>
          <button
            onClick={() => setActiveTab('VERIFICATIONS')}
            className={`px-3 py-2 rounded-lg transition-colors relative ${
              activeTab === 'VERIFICATIONS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Verify Activities
            {myMenteePendingActivities.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                {myMenteePendingActivities.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('MENTORING')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'MENTORING' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mentoring Sessions
          </button>
          <button
            onClick={() => setActiveTab('ACTION_PLANS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'ACTION_PLANS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Action Plans
          </button>
          <button
            onClick={() => setActiveTab('COMMUNICATION')}
            className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'COMMUNICATION' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
            Communication
          </button>
          <button
            type="button"
            onClick={() => {
              setDeregisterError('');
              setShowDeregisterModal(true);
            }}
            className="px-3 py-2 rounded-lg text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer ml-auto"
            title="Deregister and delete faculty account"
          >
            <UserX className="w-3.5 h-3.5 text-rose-600" />
            <span>Deregister Account</span>
          </button>
        </div>
      </div>

      {/* 1. MENTOR DASHBOARD (Section 13) */}
      {activeTab === 'DASHBOARD' && (
        <div className="space-y-6">
          {/* Executive Portal Banner & Capacity Indicator */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl shadow-indigo-950/20 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-indigo-700/40">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Executive Academic Mentorship Console</span>
              </div>
              <h2 className="text-2xl font-black tracking-tight text-white">
                Faculty Workspace & Mentoring Overview
              </h2>
              <p className="text-xs text-slate-300 max-w-xl">
                Real-time tracking of assigned student scholars, continuous internal evaluations (CIE), daily attendance compliance, and verifiable e-portfolios.
              </p>
            </div>

            {/* Capacity Meter (Strict 10 Mentees Limit) */}
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/15 min-w-[260px] text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-indigo-200 uppercase tracking-wider font-bold text-[10px]">
                  Mentee Capacity Quota
                </span>
                <span className="font-mono font-bold text-white text-xs">
                  {myMentees.length} / 10 Active
                </span>
              </div>
              {/* Progress bar */}
              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full transition-all rounded-full ${
                    myMentees.length >= 10
                      ? 'bg-rose-500'
                      : myMentees.length >= 8
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, (myMentees.length / 10) * 100)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-300 flex items-center justify-between">
                <span>{10 - myMentees.length} Slots Available</span>
                <span className="text-emerald-300 font-semibold">VTU Compliant</span>
              </p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Assigned Mentees</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{myMentees.length}</p>
              <span className="text-[11px] text-slate-500">Max Capacity: 10 Scholars</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-rose-600 uppercase tracking-wide">Mentees At-Risk</span>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {myMentees.filter((m) => getStudentRiskAnalysis(m.id).riskLevel === 'RED').length}
              </p>
              <span className="text-[11px] text-rose-500">Immediate action required</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-amber-600 uppercase tracking-wide">Pending Verifications</span>
              <p className="text-2xl font-bold text-amber-600 mt-1">{myMenteePendingActivities.length}</p>
              <span className="text-[11px] text-slate-500">Certificates & proofs</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">Active Action Plans</span>
              <p className="text-2xl font-bold text-indigo-700 mt-1">
                {actionPlans.filter((p) => p.mentorId === currentMentor.id && p.status !== 'Closed').length}
              </p>
              <span className="text-[11px] text-slate-500">In-progress developmental</span>
            </div>
          </div>

          {/* Executive Explorer Hub (Invites the user to explore every module) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-600" />
                  Explore Academic Portal Modules
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any feature below to inspect, enter records, or verify scholar achievements.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('DAILY_ATTENDANCE')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-700 block">
                    Daily Attendance Studio
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Record class attendance, view roster percentages, and verify VTU 75% compliance.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('IA_MARKS')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-700 block">
                    IA Marks & Evaluation
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Record IA1, IA2, IA3 test scores, assignments, and calculate student CIE standing.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('MY_MENTEES')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Users className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-700 block">
                    Assigned Mentee Dossiers
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Access complete academic profile, parent contacts, risk ratings, and full records.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('VERIFICATIONS')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Award className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-700">
                      Portfolio Verifications
                    </span>
                    {myMenteePendingActivities.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                        {myMenteePendingActivities.length}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Verify student certificates, technical hackathons, awards, and paper publications.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('MENTORING')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-700 block">
                    Counseling & Mentoring Logs
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Conduct confidential 1-on-1 counseling, document discussions, and set follow-ups.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ACTION_PLANS')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <ListTodo className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-700 block">
                    Developmental Action Plans
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Design structured recovery milestones for students with attendance or IA shortages.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* ASSIGNED MENTEES OVERVIEW (Requirement 2 & 4) */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                    <Users className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900">Your Assigned Mentees ({myMentees.length}/10)</h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Students officially assigned under your academic guidance. View their USN, department, semester, attendance, and IA performance.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddMenteeModal(true)}
                  disabled={myMentees.length >= 10}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer ${
                    myMentees.length >= 10
                      ? 'bg-slate-400 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                  title={myMentees.length >= 10 ? 'Maximum 10 students limit reached' : 'Add new mentee'}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {myMentees.length >= 10 ? 'Mentee Limit Reached (10/10)' : 'Add New Mentee'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('MY_MENTEES')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Full Mentee Roster &rarr;
                </button>
              </div>
            </div>

            {myMentees.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-2">
                <Users className="w-10 h-10 text-slate-400 mx-auto" />
                <h4 className="text-sm font-bold text-slate-700">No Mentees Assigned Yet</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Students can choose you as their faculty mentor when creating their account, or you can add new mentees directly using the button above.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddMenteeModal(true)}
                  className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add First Mentee
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">USN</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3 text-center">Sem / Sec</th>
                      <th className="px-4 py-3 text-center">Attendance %</th>
                      <th className="px-4 py-3 text-center">IA Average</th>
                      <th className="px-4 py-3 text-center">Risk Tier</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myMentees.map((stud) => {
                      const att = getStudentAttendanceSummary(stud.id);
                      const risk = getStudentRiskAnalysis(stud.id);
                      const studDept = departments.find((d) => d.id === stud.departmentId) || STANDARD_COLLEGE_DEPARTMENTS.find((d) => d.id === stud.departmentId);

                      return (
                        <tr key={stud.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3 font-mono font-bold text-indigo-900">{stud.usn}</td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-slate-900 block">{stud.name}</span>
                            <span className="text-[11px] text-slate-400">{stud.email}</span>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-700">
                            {studDept?.code || 'ISE'}
                          </td>
                          <td className="px-4 py-3 text-center font-medium text-slate-700">
                            Sem {stud.semester} • {stud.sectionId.includes('b') ? 'B' : 'A'}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded font-bold ${att.overallPercentage >= 75 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                              {att.overallPercentage}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-slate-800">
                            {risk.iaAverage}%
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              risk.riskLevel === 'RED'
                                ? 'bg-rose-100 text-rose-800'
                                : risk.riskLevel === 'YELLOW'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {risk.riskLevel === 'RED' ? '⚠ Red Risk' : risk.riskLevel === 'YELLOW' ? '⚡ Watch' : '✓ Good'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedStudentForPortfolio(stud)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px] shadow-2xs transition-all cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3 text-indigo-200" />
                                <span>Explore</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSessionStudentId(stud.id);
                                  setShowAddSessionModal(true);
                                }}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-[11px] transition-colors cursor-pointer"
                              >
                                Counsel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditStudent(stud)}
                                className="p-1 hover:bg-slate-100 text-slate-500 rounded cursor-pointer"
                                title="Edit mentee details"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 28: SMART MENTOR RECOMMENDATIONS */}
          <div className="bg-linear-to-r from-indigo-50/70 via-purple-50/50 to-white p-6 rounded-xl border border-indigo-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <h3 className="font-bold text-indigo-950 text-base">Smart Mentor Recommendations (Rule-Based Engine)</h3>
            </div>
            <p className="text-xs text-slate-600">
              Automatic triggers derived from attendance trends and internal assessment progression across your mentees:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
              {myMentees.map((m) => {
                const analysis = getStudentRiskAnalysis(m.id);
                return (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-lg border bg-white text-xs ${
                      analysis.riskLevel === 'RED'
                        ? 'border-rose-300 ring-1 ring-rose-200'
                        : analysis.riskLevel === 'YELLOW'
                        ? 'border-amber-300'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-bold text-slate-900">{m.name} ({m.usn})</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        analysis.riskLevel === 'RED'
                          ? 'bg-rose-100 text-rose-800'
                          : analysis.riskLevel === 'YELLOW'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {analysis.riskLevel} • {analysis.trend}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mb-2">
                      Attendance: <strong>{analysis.attendancePercentage}%</strong> | IA Avg: <strong>{analysis.iaAverage}%</strong>
                    </div>
                    <div className="space-y-1 bg-slate-50 p-2 rounded border border-slate-100 text-slate-700">
                      <p className="font-semibold text-[11px] text-indigo-900">Recommended Action:</p>
                      {analysis.recommendations.map((rec, idx) => (
                        <p key={idx} className="flex items-start gap-1.5">
                          <span className="text-indigo-600">•</span>
                          <span>{rec}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* VOLUNTARY FACULTY DEREGISTRATION SECTION (User Request) */}
          <div className="bg-white rounded-2xl border border-rose-200 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-rose-100 text-rose-700 rounded-lg">
                  <UserX className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  Voluntary Faculty Mentorship Deregistration & Data Deletion
                </h3>
              </div>
              <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
                If you are no longer interested in continuing as a faculty mentor, you can voluntarily deregister your faculty profile and permanently delete your account data. Your {myMentees.length} assigned students will be released back to the unassigned student pool so they can register under another faculty mentor.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeregisterError('');
                setShowDeregisterModal(true);
              }}
              className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Deregister & Delete My Data</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. DAILY ATTENDANCE (Section 14 & 15) */}
      {/* Faculty selects or manually enters Branch, Batch, Semester, Section, Subject Code/Name and Date. With Edit & Submit for all options. */}
      {activeTab === 'DAILY_ATTENDANCE' && (
        <div className="space-y-6">
          {/* Active Editing Session Alert */}
          {editingSessionId && (
            <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2 text-xs text-amber-900">
                <Edit className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Currently Editing Recorded Session:</strong> {attDateCustom} • {attSubjectCodeCustom} ({attSubjectNameCustom}) — Branch: {attBranchCustom}, Sem: {attSemesterCustom}, Sec: {attSectionCustom}. Modify options or attendance status and click <strong>Submit Daily Attendance</strong> to update.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingSessionId(null)}
                className="px-3 py-1 bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer"
              >
                Cancel Edit
              </button>
            </div>
          )}

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  Faculty Daily Class Attendance Entry
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record and update class attendance for Branch, Batch, Semester, Section, Subject, and Date. Everything updates student records and portfolios instantly.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3.5 py-2 rounded-lg transition-colors cursor-pointer shadow-2xs"
                >
                  <UserPlus className="w-4 h-4 text-blue-600" /> Enroll Student to Session
                </button>
                <button
                  onClick={() => setShowAttExcelModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Upload Attendance CSV
                </button>
              </div>
            </div>

            {/* Scope Selector: My Mentees vs Class Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAttScope('MY_MENTEES')}
                  className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                    attScope === 'MY_MENTEES'
                      ? 'bg-white text-blue-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  My Assigned Mentees ({myMentees.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAttScope('FILTERED')}
                  className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                    attScope === 'FILTERED'
                      ? 'bg-white text-blue-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Department Roster ({students.length})
                </button>
              </div>
              <span className="text-xs text-slate-500">
                {attScope === 'MY_MENTEES'
                  ? 'Showing all students assigned under your faculty mentorship'
                  : 'Showing enrolled students filtered by branch, batch, and section'}
              </span>
            </div>

            {/* CLASS INFORMATION FORM */}
            <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Edit className="w-4 h-4 text-blue-600" />
                  Class & Session Information
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
                {/* Branch */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch</label>
                  <input
                    type="text"
                    placeholder="e.g. ISE, CSE, AIML"
                    value={attBranchCustom}
                    onChange={(e) => setAttBranchCustom(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                  />
                </div>

                {/* Batch */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch</label>
                  <input
                    type="text"
                    placeholder="e.g. 2024–2028"
                    value={attBatchCustom}
                    onChange={(e) => setAttBatchCustom(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                  />
                </div>

                {/* Semester */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    placeholder="1 - 8"
                    value={attSemesterCustom}
                    onChange={(e) => setAttSemesterCustom(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs font-semibold"
                  />
                </div>

                {/* Section */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    placeholder="e.g. Section A, B"
                    value={attSectionCustom}
                    onChange={(e) => setAttSectionCustom(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                  />
                </div>

                {/* Subject Code */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject Code</label>
                  <input
                    type="text"
                    placeholder="e.g. 21IS42, 21CS32"
                    value={attSubjectCodeCustom}
                    onChange={(e) => setAttSubjectCodeCustom(e.target.value.toUpperCase())}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                  />
                </div>

                {/* Date */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={attDateCustom}
                    onChange={(e) => setAttDateCustom(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs cursor-pointer"
                  />
                </div>
              </div>

              {/* Subject Full Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Design & Analysis of Algorithms"
                    value={attSubjectNameCustom}
                    onChange={(e) => setAttSubjectNameCustom(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                  />
                </div>
                <div className="flex items-end justify-between gap-2">
                  <p className="text-[11px] text-slate-500">
                    Active session stamped: <strong>{attBranchCustom}</strong> • <strong>{attBatchCustom}</strong> • <strong>Sem {attSemesterCustom} {attSectionCustom}</strong> • <strong>{attSubjectCodeCustom}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddStudentModal(true)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Enroll Student to Session
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Actions & Roster Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Class Roster: {classStudents.length} Students
                </span>
                <span className="text-[11px] text-slate-400">
                  ({classStudents.filter((s) => getInitialStatus(s.id) === 'PRESENT').length} Present,{' '}
                  {classStudents.filter((s) => getInitialStatus(s.id) === 'ABSENT').length} Absent)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={handleMarkAllAbsent}
                  className="px-3 py-1.5 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                >
                  Mark All Absent
                </button>
              </div>
            </div>

            {/* Attendance Roster Table */}
            {classStudents.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-3">
                <Users className="w-10 h-10 text-slate-400 mx-auto" />
                <h4 className="text-sm font-bold text-slate-800">No Students Found Under Current Selection</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  You can immediately load your assigned mentees or enroll students with their USN & Name for this attendance session.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddStudentModal(true)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-4 h-4" /> Enroll Student to Session
                  </button>
                  {myMentees.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttScope('MY_MENTEES');
                        setAttBranch('ALL');
                        setAttBatch('ALL');
                        setAttSemester(0);
                        setAttSection('ALL');
                      }}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-lg shadow-2xs transition-colors cursor-pointer"
                    >
                      Load My Assigned Mentees ({myMentees.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAttScope('FILTERED');
                      setAttBranch('ALL');
                      setAttBatch('ALL');
                      setAttSemester(0);
                      setAttSection('ALL');
                    }}
                    className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-3">USN</th>
                      <th className="px-6 py-3">Student Name</th>
                      <th className="px-6 py-3 text-center">Current Att %</th>
                      <th className="px-6 py-3 text-center">Status for {attDateCustom}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classStudents.map((stud) => {
                      const stats = getStudentAttendanceSummary(stud.id);
                      const currentStatus = getInitialStatus(stud.id);

                      return (
                        <tr key={stud.id} className="hover:bg-slate-50/80">
                          <td className="px-6 py-3 font-mono font-bold text-slate-800">{stud.usn}</td>
                          <td className="px-6 py-3 font-semibold text-slate-900">{stud.name}</td>
                          <td className="px-6 py-3 text-center">
                            <span className={`font-bold ${stats.overallPercentage >= 75 ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {stats.overallPercentage}%
                            </span>
                          </td>
                          <td className="px-6 py-3 text-center">
                            <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                              <button
                                type="button"
                                onClick={() => handleMarkStatus(stud.id, 'PRESENT')}
                                className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                                  currentStatus === 'PRESENT'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-emerald-700'
                                }`}
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMarkStatus(stud.id, 'ABSENT')}
                                className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                                  currentStatus === 'ABSENT'
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-rose-700'
                                }`}
                              >
                                Absent
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMarkStatus(stud.id, 'LATE')}
                                className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                                  currentStatus === 'LATE'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-amber-700'
                                }`}
                              >
                                Late
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Submission Button & Feedback */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              {attSavedFeedback ? (
                <div className="flex items-center gap-2 font-bold text-xs px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    Attendance recorded & updated successfully! Saved with Branch: {attBranchCustom}, Batch: {attBatchCustom}, Sem: {attSemesterCustom}, Sec: {attSectionCustom}, Subject: {attSubjectCodeCustom} ({attSubjectNameCustom}), Date: {attDateCustom}.
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="flex items-center gap-1 text-slate-600 font-medium">
                    Daily class attendance records are saved and applied to student portfolios immediately.
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={handleSubmitDailyAttendance}
                className="px-5 py-2.5 text-white text-xs font-bold rounded-lg shadow-sm transition-all flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {editingSessionId ? 'Submit & Update Session' : 'Submit Daily Attendance'}
              </button>
            </div>
          </div>

          {/* RECORDED ATTENDANCE SESSIONS (WITH EDIT & RE-SUBMIT) */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                  Recorded Attendance History & Sessions
                </h3>
                <p className="text-xs text-slate-500">
                  Select any previously recorded session to edit options or student statuses, and re-submit updates.
                </p>
              </div>
              <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-semibold">
                {recordedAttendanceSessions.length} Recorded Sessions
              </span>
            </div>

            {recordedAttendanceSessions.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                No attendance sessions recorded yet. Complete and submit the form above to record your first class attendance.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Subject (Code & Name)</th>
                      <th className="px-4 py-3">Branch & Batch</th>
                      <th className="px-4 py-3 text-center">Sem & Sec</th>
                      <th className="px-4 py-3 text-center">Present / Total</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recordedAttendanceSessions.map((session, sIdx) => {
                      const presentCount = session.entries.filter((e) => e.status === 'PRESENT').length;
                      const totalCount = session.entries.length;
                      const isCurrentlyEditing = editingSessionId === `${session.date}_${session.subjectCode}`;

                      return (
                        <tr
                          key={sIdx}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            isCurrentlyEditing ? 'bg-amber-50/70 ring-1 ring-amber-300' : ''
                          }`}
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                            {session.date}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-800">
                            <span className="font-mono font-bold text-indigo-700">{session.subjectCode}</span>
                            <span className="text-slate-500 ml-1.5">• {session.subjectName}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {session.branchName} • {session.batchName}
                          </td>
                          <td className="px-4 py-3 text-center font-semibold text-slate-700">
                            Sem {session.semester} • {session.sectionName}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="px-2 py-0.5 rounded font-bold bg-emerald-50 text-emerald-700">
                              {presentCount} / {totalCount}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEditPastSession(session)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg transition-colors cursor-pointer text-xs"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              {isCurrentlyEditing ? 'Currently Editing' : 'Edit & Re-submit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. IA MARKS (Section 16) */}
      {activeTab === 'IA_MARKS' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Internal Assessment (IA) Marks Portal</h2>
                <p className="text-xs text-slate-500">
                  Input IA 1, IA 2, IA 3 & assignment scores. Updates academic record, performance analysis, and risk analysis.
                </p>
              </div>
              <button
                onClick={() => setShowIAMarksExcelModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" /> Bulk IA Marks Upload
              </button>
            </div>

            {/* IA Entry Form */}
            <form onSubmit={handleSaveIAMarks} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Internal Assessment (IA) Marks Scoring</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student USN / Name</label>
                  <input
                    type="text"
                    placeholder="Enter student USN or Name (e.g. 3VC23IS120)"
                    value={iaStudSelect}
                    onChange={(e) => setIaStudSelect(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Course / Subject Code</label>
                  <input
                    type="text"
                    placeholder="Enter Subject Code or Name (e.g. 21IS42)"
                    value={iaSubject}
                    onChange={(e) => setIaSubject(e.target.value.toUpperCase())}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 font-mono shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">IA 1 (Max 30)</label>
                  <input
                    type="number"
                    max={30}
                    min={0}
                    value={ia1Score}
                    onChange={(e) => setIa1Score(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">IA 2 (Max 30)</label>
                  <input
                    type="number"
                    max={30}
                    min={0}
                    value={ia2Score}
                    onChange={(e) => setIa2Score(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">IA 3 (Max 30)</label>
                  <input
                    type="number"
                    max={30}
                    min={0}
                    value={ia3Score}
                    onChange={(e) => setIa3Score(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assignment / Lab (Max 20)</label>
                  <input
                    type="number"
                    max={20}
                    min={0}
                    value={iaAssignmentScore}
                    onChange={(e) => setIaAssignmentScore(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {iaSavedFeedback ? (
                  <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> IA marks saved! Academic profile updated.
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">Formula: Best 2 of IA + Assignment score.</span>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  Save Internal Assessment Marks
                </button>
              </div>
            </form>

            {/* Current Recorded IA Marks Table */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Recorded Subject IA Records</h3>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">USN</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3 text-center">IA 1 (30)</th>
                      <th className="px-4 py-3 text-center">IA 2 (30)</th>
                      <th className="px-4 py-3 text-center">IA 3 (30)</th>
                      <th className="px-4 py-3 text-center">Assignment (20)</th>
                      <th className="px-4 py-3 text-center">Best of Avg (50)</th>
                      <th className="px-4 py-3 text-center">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {iaMarks
                      .filter((m) => myMentees.some((mentee) => mentee.id === m.studentId))
                      .map((m) => {
                      const stud = students.find((s) => s.id === m.studentId);
                      const subj = subjects.find((s) => s.id === m.subjectId);
                      return (
                        <tr key={m.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3 font-bold text-slate-900">{stud?.usn}</td>
                          <td className="px-4 py-3 font-sans text-slate-700">{subj?.code} ({subj?.name})</td>
                          <td className="px-4 py-3 text-center font-bold text-slate-800">{m.ia1}</td>
                          <td className="px-4 py-3 text-center font-bold text-slate-800">{m.ia2}</td>
                          <td className="px-4 py-3 text-center font-bold text-slate-800">{m.ia3}</td>
                          <td className="px-4 py-3 text-center font-bold text-slate-800">{m.assignment}</td>
                          <td className="px-4 py-3 text-center font-bold text-indigo-700 text-xs">
                            {m.bestOfAverage}
                          </td>
                          <td className="px-4 py-3 text-center text-slate-400">{m.updatedAt}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. ASSIGNED STUDENT MANAGEMENT DASHBOARD (Requirement 1.A & 3) */}
      {activeTab === 'MY_MENTEES' && (
        <div className="space-y-6">
          {/* Top Header & Actions */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" />
                  Assigned Student Management Dashboard
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  View, add, edit profiles, attendance compliance, IA marks, and mentoring history for your {myMentees.length} assigned mentees.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setCredsCsvInput('');
                    setCredsImportErrors([]);
                    setCredsImportSuccess('');
                    setShowUploadCredsModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-lg shadow-2xs transition-colors cursor-pointer"
                  title="Upload Excel or CSV sheet with student credentials"
                >
                  <UploadCloud className="w-4 h-4 text-indigo-600" />
                  Upload Credentials (CSV/Excel)
                </button>
                <button
                  type="button"
                  onClick={handleExportMenteeCredentialsCSV}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-lg shadow-2xs transition-colors cursor-pointer"
                  title="Export dynamically generated CSV containing your assigned students"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Export Assigned List (CSV)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (myMentees.length >= 10) {
                      alert('Maximum limit reached: A mentor can have at most 10 students.');
                      return;
                    }
                    setShowAddMenteeModal(true);
                  }}
                  disabled={currentMentor.allowAddStudents === false || myMentees.length >= 10}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title={myMentees.length >= 10 ? 'Maximum 10 students limit reached under this mentor' : currentMentor.allowAddStudents === false ? 'Adding students is restricted' : 'Add new student under your mentorship'}
                >
                  <UserPlus className="w-4 h-4" />
                  {myMentees.length >= 10 ? 'Limit Reached (10/10)' : `Add New Mentee (${myMentees.length}/10)`}
                </button>
              </div>
            </div>

            {/* Metrics Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-slate-500 font-semibold block uppercase text-[10px]">Your Mentees</span>
                <span className="text-2xl font-extrabold text-slate-900">{myMentees.length}</span>
                <span className="text-[11px] text-slate-400 block mt-0.5">Capacity: {myMentees.length} / 10 Max</span>
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                <span className="text-emerald-700 font-semibold block uppercase text-[10px]">Good Standing</span>
                <span className="text-2xl font-extrabold text-emerald-700">
                  {myMentees.filter((m) => getStudentRiskAnalysis(m.id).riskLevel === 'GREEN').length}
                </span>
                <span className="text-[11px] text-emerald-600 block mt-0.5">Attendance ≥ 75%</span>
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <span className="text-amber-700 font-semibold block uppercase text-[10px]">Under Monitoring</span>
                <span className="text-2xl font-extrabold text-amber-700">
                  {myMentees.filter((m) => getStudentRiskAnalysis(m.id).riskLevel === 'YELLOW').length}
                </span>
                <span className="text-[11px] text-amber-600 block mt-0.5">Borderline metrics</span>
              </div>
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg">
                <span className="text-rose-700 font-semibold block uppercase text-[10px]">At-Risk (Shortage)</span>
                <span className="text-2xl font-extrabold text-rose-700">
                  {myMentees.filter((m) => getStudentRiskAnalysis(m.id).riskLevel === 'RED').length}
                </span>
                <span className="text-[11px] text-rose-600 block mt-0.5">Requires intervention</span>
              </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by student name, USN, email..."
                  value={menteeSearch}
                  onChange={(e) => setMenteeSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-slate-600">Risk Filter:</span>
                {[
                  { id: 'ALL', label: 'All Mentees' },
                  { id: 'GREEN', label: '✓ Good Standing' },
                  { id: 'YELLOW', label: '⚡ Watch' },
                  { id: 'RED', label: '⚠ At-Risk' },
                ].map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setMenteeRiskFilter(tier.id)}
                    className={`px-2.5 py-1 text-xs rounded-md font-semibold transition-colors cursor-pointer ${
                      menteeRiskFilter === tier.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mentee List / Cards */}
            {filteredMentees.length === 0 ? (
              <div className="p-10 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-500 text-xs">
                <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                No mentees match your search query or filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredMentees.map((mentee) => {
                  const analysis = getStudentRiskAnalysis(mentee.id);
                  const attStats = getStudentAttendanceSummary(mentee.id);
                  const menteeSessions = mentoringSessions.filter((s) => s.studentId === mentee.id);
                  const menteePlans = actionPlans.filter((p) => p.studentId === mentee.id);
                  const dept = departments.find((d) => d.id === mentee.departmentId);

                  return (
                    <div
                      key={mentee.id}
                      className={`p-5 rounded-xl border bg-white shadow-xs space-y-3.5 transition-all ${
                        analysis.riskLevel === 'RED'
                          ? 'border-rose-300 ring-1 ring-rose-200'
                          : analysis.riskLevel === 'YELLOW'
                          ? 'border-amber-300'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Mentee Profile Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100">
                              {mentee.usn}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              mentee.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                            }`}>
                              {mentee.active ? 'Active Account' : 'Deactivated'}
                            </span>
                          </div>
                          <h3 className="font-bold text-slate-900 text-base mt-1.5">{mentee.name}</h3>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-3 flex-wrap">
                            <span>Dept: <strong className="text-slate-700">{dept?.code || 'ISE'}</strong></span>
                            <span>Sem: <strong className="text-slate-700">{mentee.semester}</strong></span>
                            <span>Sec: <strong className="text-slate-700">{mentee.sectionId.includes('b') ? 'B' : 'A'}</strong></span>
                            <span>Batch: <strong className="text-slate-700">{mentee.batchId.replace('batch-', '')}</strong></span>
                          </div>
                        </div>

                        {/* Risk Tier Badge */}
                        <div className="text-right shrink-0">
                          <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold ${
                            analysis.riskLevel === 'RED'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : analysis.riskLevel === 'YELLOW'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}>
                            {analysis.riskLevel === 'RED' ? '⚠ Red Risk' : analysis.riskLevel === 'YELLOW' ? '⚡ Yellow Watch' : '✓ Green Standing'}
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-1">Trend: {analysis.trend}</span>
                        </div>
                      </div>

                      {/* Performance Indicators */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Attendance</span>
                          <span className={`font-bold text-sm ${attStats.overallPercentage >= 75 ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {attStats.overallPercentage}%
                          </span>
                          <span className="text-[10px] text-slate-400 block">{attStats.overallPercentage >= 75 ? 'Eligible' : 'Shortage'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">IA Marks Avg</span>
                          <span className="font-bold text-sm text-indigo-700">{analysis.iaAverage}%</span>
                          <span className="text-[10px] text-slate-400 block">Best 2 of IA</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Mentoring</span>
                          <span className="font-bold text-sm text-slate-800">{menteeSessions.length}</span>
                          <span className="text-[10px] text-slate-400 block">Sessions held</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Action Plans</span>
                          <span className="font-bold text-sm text-amber-700">{menteePlans.length}</span>
                          <span className="text-[10px] text-slate-400 block">Assigned</span>
                        </div>
                      </div>

                      {/* Contact & Parent Information */}
                      <div className="text-[11px] text-slate-500 space-y-1 pt-1 border-t border-slate-100">
                        <div className="flex items-center justify-between">
                          <span>Email: <strong className="text-slate-700">{mentee.email}</strong></span>
                          <span>Phone: <strong className="text-slate-700">{mentee.phone || 'N/A'}</strong></span>
                        </div>
                        {(mentee.parentName || mentee.parentPhone) && (
                          <div className="text-slate-500">
                            Parent: <strong className="text-slate-700">{mentee.parentName || 'Parent'}</strong> ({mentee.parentPhone || 'No phone'})
                          </div>
                        )}
                      </div>

                      {/* Mentor Action Toolbar */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-xs">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditStudent(mentee)}
                            className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded transition-colors cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            Edit Profile
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedStudentForPortfolio(mentee)}
                            className="font-semibold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                          >
                            Full Portfolio
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSessionStudentId(mentee.id);
                              setShowAddSessionModal(true);
                            }}
                            className="font-semibold text-slate-700 hover:text-indigo-600 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded transition-colors cursor-pointer"
                          >
                            + Mentoring
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlanStudentId(mentee.id);
                              setShowAddPlanModal(true);
                            }}
                            className="font-semibold text-slate-700 hover:text-amber-600 bg-amber-50 hover:bg-amber-100 text-amber-800 px-2.5 py-1 rounded transition-colors cursor-pointer"
                          >
                            + Action Plan
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. EXTRA ACTIVITY VERIFICATION (Section 20 & 21) */}
      {/* Assigned mentor reviews activity and proof and can Approve or Reject */}
      {activeTab === 'VERIFICATIONS' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-indigo-600" />
                  Student Extra-Curricular & Certification Verification
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inspect student submitted certificates, technical competitions, sports, workshops, and verify or reject with feedback.
                </p>
              </div>

              {/* Status Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-slate-600">Status:</span>
                {[
                  { id: 'ALL', label: `All (${myMenteeAllActivities.length})` },
                  { id: 'Pending', label: `Pending (${myMenteePendingActivities.length})` },
                  { id: 'Approved', label: `Verified (${myMenteeVerifiedActivities.length})` },
                  { id: 'Rejected', label: `Rejected (${myMenteeRejectedActivities.length})` },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setVerifStatusFilter(pill.id as any)}
                    className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer ${
                      verifStatusFilter === pill.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredReviewActivities.length === 0 ? (
              <div className="p-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                <Award className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                No activity submissions match the selected verification filter.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredReviewActivities.map((act) => {
                  const student = students.find((s) => s.id === act.studentId);
                  const isPending = act.status === 'Pending';
                  const isVerified = act.status === 'Approved';
                  const isRejected = act.status === 'Rejected';

                  return (
                    <div
                      key={act.id}
                      className={`p-4.5 bg-white rounded-xl border shadow-xs space-y-3 transition-all ${
                        isPending
                          ? 'border-amber-200 bg-amber-50/20'
                          : isVerified
                          ? 'border-emerald-200 bg-emerald-50/15'
                          : 'border-rose-200 bg-rose-50/15'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                              {student?.usn || 'USN'}
                            </span>
                            <span className="font-semibold text-slate-900 text-xs">{student?.name}</span>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${
                                act.activityType === 'Technical'
                                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                                  : 'bg-purple-50 text-purple-800 border-purple-200'
                              }`}
                            >
                              {act.activityType || 'Technical'}
                            </span>
                            <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                              {act.category}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                                isPending
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : isVerified
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-rose-100 text-rose-800 border border-rose-300'
                              }`}
                            >
                              {isPending ? 'Pending Verification' : isVerified ? 'Verified' : 'Rejected'}
                            </span>
                          </div>

                          <h4 className="font-bold text-slate-900 text-sm mt-1">{act.title}</h4>
                          {act.eventCompetitionName && (
                            <p className="text-xs text-indigo-800 font-semibold">
                              Event / Competition: {act.eventCompetitionName}
                            </p>
                          )}
                          <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                            <span>
                              Participation Date: <strong className="text-slate-700">{act.dateOfParticipation || act.eventDate || act.issueDate}</strong>
                            </span>
                            <span>
                              Host / Organization: <strong className="text-slate-700">{act.organization}</strong>
                            </span>
                            <span>Submitted: {act.submittedAt}</span>
                          </div>

                          {/* Mentor Remarks Display */}
                          {act.mentorRemarks && (
                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs mt-2">
                              <span className="font-bold text-slate-700 block text-[11px] uppercase tracking-wider">
                                Mentor Verification Remarks:
                              </span>
                              <p className="text-slate-800 mt-0.5">{act.mentorRemarks}</p>
                            </div>
                          )}
                        </div>

                        {/* Certificate Proof Preview & Action Buttons */}
                        <div className="shrink-0 flex items-center gap-2 flex-wrap">
                          {act.proofUrl && (
                            <a
                              href={act.proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-100 font-semibold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> View Certificate
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedActivityForReview(act);
                              setMentorRemarksInput(act.mentorRemarks || (isVerified ? 'Verified with department records' : 'Verified with event organizer.'));
                            }}
                            className="text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg shadow-xs cursor-pointer flex items-center gap-1"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {isPending ? 'Verify / Reject' : 'Update Decision'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. MENTORING SESSIONS (Section 23) */}
      {/* Mentor records student, date, discussion, problems/concerns, observation, advice and follow-up date */}
      {activeTab === 'MENTORING' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Continuous Mentoring Counseling Sessions</h2>
                <p className="text-xs text-slate-500">Record structured observations, concerns, advice, and schedule follow-ups</p>
              </div>
              <button
                onClick={() => setShowAddSessionModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" /> Log New Mentoring Session
              </button>
            </div>

            <div className="space-y-3">
              {mentoringSessions
                .filter((sess) => sess.mentorId === currentMentor.id || myMentees.some((m) => m.id === sess.studentId))
                .map((sess) => {
                const stud = students.find((s) => s.id === sess.studentId);

                return (
                  <div key={sess.id} className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                          {stud?.usn}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{stud?.name}</span>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <span>Session Date: <strong>{sess.date}</strong></span>
                        <span className="block text-[11px] text-indigo-600 font-semibold">
                          Follow-up Scheduled: {sess.followUpDate}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200">
                        <span className="font-semibold text-slate-700 block uppercase text-[10px]">
                          Discussion Points & Problems
                        </span>
                        <p className="text-slate-800 mt-1">{sess.discussion}</p>
                        {sess.problemsConcerns && (
                          <p className="text-rose-700 mt-1 italic">Concerns: {sess.problemsConcerns}</p>
                        )}
                      </div>

                      <div className="bg-white p-3 rounded-lg border border-slate-200">
                        <span className="font-semibold text-slate-700 block uppercase text-[10px]">
                          Mentor Observations & Advice
                        </span>
                        <p className="text-slate-800 mt-1">{sess.advice}</p>
                        {sess.observation && (
                          <p className="text-slate-500 mt-1 italic">Observation: {sess.observation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 7. ACTION PLANS (Section 24) */}
      {/* Mentor creates action plans with student, problem, action, target date and status: Pending, In Progress, Completed, Closed */}
      {activeTab === 'ACTION_PLANS' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Student Action & Improvement Plans</h2>
                <p className="text-xs text-slate-500">Target-driven developmental intervention plans</p>
              </div>
              <button
                onClick={() => setShowAddPlanModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" /> Create Action Plan
              </button>
            </div>

            <div className="space-y-3">
              {actionPlans
                .filter((plan) => plan.mentorId === currentMentor.id || myMentees.some((m) => m.id === plan.studentId))
                .map((plan) => {
                const stud = students.find((s) => s.id === plan.studentId);

                return (
                  <div key={plan.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono text-xs font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                          {stud?.usn}
                        </span>
                        <span className="font-bold text-slate-900 text-sm ml-2">{stud?.name}</span>
                        <h4 className="font-semibold text-rose-800 text-xs mt-1.5">Problem: {plan.problem}</h4>
                        <p className="text-xs text-slate-700 mt-1">
                          <strong>Action Mandated:</strong> {plan.action}
                        </p>
                        {plan.progressNotes && (
                          <p className="text-xs text-slate-500 mt-1 italic">Progress: {plan.progressNotes}</p>
                        )}
                      </div>

                      <div className="text-right space-y-2">
                        <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${
                          plan.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : plan.status === 'In Progress'
                            ? 'bg-blue-100 text-blue-800'
                            : plan.status === 'Closed'
                            ? 'bg-slate-200 text-slate-600'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {plan.status}
                        </span>
                        <p className="text-xs text-slate-500">Target: {plan.targetDate}</p>

                        {/* Status switcher */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateActionPlanStatus(plan.id, 'In Progress', 'Active follow-up underway')}
                            className="text-[10px] bg-white border border-slate-300 px-2 py-0.5 rounded font-medium hover:bg-slate-100"
                          >
                            In Progress
                          </button>
                          <button
                            onClick={() => updateActionPlanStatus(plan.id, 'Completed', 'Student accomplished target milestone')}
                            className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-300 px-2 py-0.5 rounded font-medium hover:bg-emerald-100"
                          >
                            Mark Completed
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 8. MENTOR–MENTEE TWO-WAY COMMUNICATION SYSTEM */}
      {activeTab === 'COMMUNICATION' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            {/* Communication Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-indigo-600" />
                  Mentor–Mentee Communication Hub
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Send public announcements to your mentor group or conduct private 1-on-1 counseling with individual students.
                </p>
              </div>

              {/* Mode Switcher: Public vs Private */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCommMode('PUBLIC')}
                  className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    commMode === 'PUBLIC'
                      ? 'bg-white text-indigo-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Public Announcements ({publicMessages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCommMode('PRIVATE')}
                  className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    commMode === 'PRIVATE'
                      ? 'bg-white text-indigo-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Private 1-on-1
                </button>
              </div>
            </div>

            {/* A. PUBLIC COMMUNICATION */}
            {commMode === 'PUBLIC' ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Public Group Announcements</span>
                    <p className="text-blue-800 text-[11px] mt-0.5">
                      Messages posted here are broadcast to all {myMentees.length} students assigned to you ({currentMentor.name}). Mentees in this mentor group can view and respond.
                    </p>
                  </div>
                </div>

                {/* Message Feed */}
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 min-h-[300px] max-h-[460px] overflow-y-auto space-y-3">
                  {publicMessages.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                      <MessageCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      No public announcements yet. Post a message below to notify your mentees.
                    </div>
                  ) : (
                    publicMessages.map((msg) => {
                      const isMentor = msg.senderRole === 'FACULTY_MENTOR';
                      return (
                        <div
                          key={msg.id}
                          className={`p-3.5 rounded-xl border max-w-2xl text-xs space-y-1.5 ${
                            isMentor
                              ? 'bg-indigo-50/70 border-indigo-200 ml-auto'
                              : 'bg-white border-slate-200 mr-auto shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900">{msg.senderName}</span>
                              <span
                                className={`px-2 py-0.2 rounded-full font-bold text-[9px] uppercase tracking-wider ${
                                  isMentor ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {isMentor ? 'Faculty Mentor' : 'Student'}
                              </span>
                            </div>
                            <span className="text-slate-400 text-[10px]">{msg.timestamp}</span>
                          </div>
                          <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Post New Announcement */}
                <form onSubmit={handleSendPublicBroadcast} className="space-y-2">
                  <div className="relative">
                    <textarea
                      rows={3}
                      required
                      value={publicBroadcastText}
                      onChange={(e) => setPublicBroadcastText(e.target.value)}
                      placeholder="Write an announcement or instruction for all your assigned mentees..."
                      className="w-full p-3 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!publicBroadcastText.trim()}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Broadcast Announcement
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* B. PRIVATE 1-ON-1 COMMUNICATION */
              <div className="space-y-4">
                {/* Student Selector */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-indigo-600" />
                    <span className="font-bold text-slate-800">Select Student for Private Communication:</span>
                  </div>
                  <div className="w-full sm:w-72">
                    <select
                      value={selectedPrivateMenteeId}
                      onChange={(e) => setSelectedPrivateMenteeId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 cursor-pointer shadow-2xs"
                    >
                      {myMentees.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.usn})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {activePrivateStudent ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-purple-700" />
                        <span className="font-semibold">
                          Confidential Private Channel with {activePrivateStudent.name} ({activePrivateStudent.usn})
                        </span>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded border border-purple-200">
                        Encrypted & Private
                      </span>
                    </div>

                    {/* Private Feed */}
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 min-h-[300px] max-h-[460px] overflow-y-auto space-y-3">
                      {privateMessages.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 text-xs">
                          <Lock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          No private messages exchanged yet with {activePrivateStudent.name}. Type below to send a confidential message.
                        </div>
                      ) : (
                        privateMessages.map((msg) => {
                          const isMentor = msg.senderRole === 'FACULTY_MENTOR';
                          return (
                            <div
                              key={msg.id}
                              className={`p-3.5 rounded-xl border max-w-2xl text-xs space-y-1.5 ${
                                isMentor
                                  ? 'bg-indigo-50/80 border-indigo-200 ml-auto'
                                  : 'bg-white border-slate-200 mr-auto shadow-2xs'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3 text-[11px]">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-slate-900">{msg.senderName}</span>
                                  <span
                                    className={`px-2 py-0.2 rounded-full font-bold text-[9px] uppercase tracking-wider ${
                                      isMentor ? 'bg-indigo-600 text-white' : 'bg-purple-600 text-white'
                                    }`}
                                  >
                                    {isMentor ? 'Faculty Mentor' : 'Mentee Scholar'}
                                  </span>
                                </div>
                                <span className="text-slate-400 text-[10px]">{msg.timestamp}</span>
                              </div>
                              <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Send Private Message */}
                    <form onSubmit={handleSendPrivateMessage} className="space-y-2">
                      <div className="relative">
                        <textarea
                          rows={3}
                          required
                          value={privateMessageText}
                          onChange={(e) => setPrivateMessageText(e.target.value)}
                          placeholder={`Type a private and confidential message for ${activePrivateStudent.name}...`}
                          className="w-full p-3 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-600 font-medium"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={!privateMessageText.trim()}
                          className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send Private Message
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                    Please assign or register students first to start a private conversation.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Mentee Credentials Excel/CSV Modal */}
      {showUploadCredsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full p-6 border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Upload Mentee Credentials</h3>
                  <p className="text-xs text-slate-500">
                    Import Excel or CSV containing credentials of students assigned to {currentMentor.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadCredsModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {/* Quota Notice */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
              <span className="text-slate-600">Current Mentee Capacity:</span>
              <span className="font-bold text-slate-900">{myMentees.length} / 10 Assigned</span>
            </div>

            {/* Feedback Notifications */}
            {credsImportSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{credsImportSuccess}</span>
              </div>
            )}

            {credsImportErrors.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Import Validation Issues:</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                  {credsImportErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Instructions & Template Download */}
            <div className="flex items-center justify-between gap-3 text-xs bg-indigo-50/60 p-3 rounded-xl border border-indigo-100">
              <div className="text-slate-700 space-y-0.5">
                <span className="font-bold text-indigo-950 block">Expected CSV Headers:</span>
                <p className="text-[11px] font-mono text-slate-600">Student Name, USN, Branch, Semester, Login Password</p>
              </div>
              <button
                type="button"
                onClick={handleDownloadCredentialsTemplate}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 rounded-lg font-bold text-xs shadow-2xs flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Template
              </button>
            </div>

            {/* File Chooser */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                Select CSV File or Paste Below
              </label>
              <input
                type="file"
                accept=".csv, .txt"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (evt) => {
                    if (typeof evt.target?.result === 'string') {
                      setCredsCsvInput(evt.target.result);
                    }
                  };
                  reader.readAsText(file);
                }}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              />
            </div>

            {/* CSV Raw Data Textarea */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                CSV Data Content
              </label>
              <textarea
                rows={6}
                value={credsCsvInput}
                onChange={(e) => setCredsCsvInput(e.target.value)}
                placeholder="Student Name,USN,Branch,Semester,Login Password&#10;Aakash Sharma,1MS23IS001,ISE,4,Pass@2026&#10;Bhavya Patel,1MS23IS002,ISE,4,Pass@2026"
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowUploadCredsModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isImportingCreds}
                onClick={handleImportCredentialsSubmit}
                className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <UploadCloud className="w-4 h-4" />
                {isImportingCreds ? 'Importing...' : 'Import Student Credentials'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Excel Modals (Section 31 & 32) */}
      <SmartExcelModal
        isOpen={showAttExcelModal}
        onClose={() => setShowAttExcelModal(false)}
        title="Upload Daily Attendance (CSV / Excel)"
        moduleType="attendance"
        defaultSubjectCode={attSubjectCodeCustom || '21IS41'}
        defaultDate={attDateCustom || new Date().toISOString().split('T')[0]}
        onImport={(rows) => {
          importAttendanceCSV(rows);
        }}
      />

      <SmartExcelModal
        isOpen={showIAMarksExcelModal}
        onClose={() => setShowIAMarksExcelModal(false)}
        title="Upload IA Marks (CSV / Excel)"
        moduleType="ia_marks"
        defaultSubjectCode={iaSubject || attSubjectCodeCustom || '21IS41'}
        onImport={(rows) => {
          importIAMarksCSV(rows as any);
        }}
      />

      {/* Activity Verification Decision Modal (Section 21) */}
      {selectedActivityForReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Verify Student Achievement</h3>
            <div className="p-3.5 bg-slate-50 rounded-xl text-xs space-y-1.5 border border-slate-200">
              <p><strong>Title:</strong> {selectedActivityForReview.title}</p>
              <p>
                <strong>Type:</strong>{' '}
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    selectedActivityForReview.activityType === 'Technical'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-purple-100 text-purple-800'
                  }`}
                >
                  {selectedActivityForReview.activityType || 'Technical'}
                </span>
              </p>
              <p><strong>Category:</strong> {selectedActivityForReview.category}</p>
              <p><strong>Date of Event:</strong> {selectedActivityForReview.eventDate || selectedActivityForReview.issueDate}</p>
              <p><strong>Organization / Host:</strong> {selectedActivityForReview.organization}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mentor Remarks / Feedback</label>
              <textarea
                rows={3}
                value={mentorRemarksInput}
                onChange={(e) => setMentorRemarksInput(e.target.value)}
                placeholder="Enter verification comments or reason for decision..."
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedActivityForReview(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  verifyExtraActivity(selectedActivityForReview.id, 'Rejected', mentorRemarksInput || 'Proof document insufficient');
                  setSelectedActivityForReview(null);
                }}
                className="px-3.5 py-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
              >
                Reject Activity
              </button>
              <button
                type="button"
                onClick={() => {
                  verifyExtraActivity(selectedActivityForReview.id, 'Approved', mentorRemarksInput || 'Verified');
                  setSelectedActivityForReview(null);
                }}
                className="px-4 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs"
              >
                Approve & Add to Portfolio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Mentoring Session Modal */}
      {showAddSessionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Record Mentoring Counseling Session</h3>
            <form onSubmit={handleCreateSession} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mentee Student *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter student USN or Name"
                  value={sessionStudentId}
                  onChange={(e) => setSessionStudentId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Discussion Topic / Agenda</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Review of attendance shortage & laboratory backlog"
                  value={sessionDiscussion}
                  onChange={(e) => setSessionDiscussion(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Problems & Concerns Identified</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Health setback early in semester, difficulty in OS threads concepts"
                  value={sessionProblems}
                  onChange={(e) => setSessionProblems(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mentor Observation</label>
                <input
                  type="text"
                  placeholder="e.g. Student shows commitment but lacks structured study schedule"
                  value={sessionObservation}
                  onChange={(e) => setSessionObservation(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Advice & Guidance Provided</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Attend tutorial hours, complete compensatory lab exercises by Friday"
                  value={sessionAdvice}
                  onChange={(e) => setSessionAdvice(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Follow-up Date</label>
                <input
                  type="date"
                  value={sessionFollowUp}
                  onChange={(e) => setSessionFollowUp(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddSessionModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Save Mentoring Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Action Plan Modal */}
      {showAddPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Create Student Action Plan</h3>
            <form onSubmit={handleCreatePlan} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mentee Student *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter student USN or Name"
                  value={planStudentId}
                  onChange={(e) => setPlanStudentId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Identified Problem</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Attendance below 60% in DBMS & OS"
                  value={planProblem}
                  onChange={(e) => setPlanProblem(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mandated Corrective Action</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. 100% attendance in all classes, 3 remedial lab submissions"
                  value={planAction}
                  onChange={(e) => setPlanAction(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Completion Date</label>
                <input
                  type="date"
                  value={planTargetDate}
                  onChange={(e) => setPlanTargetDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddPlanModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Save Action Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Portfolio Modal Popup */}
      {selectedStudentForPortfolio && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs p-4 flex items-center justify-center">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <StudentPortfolioView
              student={selectedStudentForPortfolio}
              mentor={currentMentor}
              department={departments.find((d) => d.id === selectedStudentForPortfolio.departmentId)}
              branch={branches.find((b) => b.id === selectedStudentForPortfolio.branchId)}
              batch={batches.find((b) => b.id === selectedStudentForPortfolio.batchId)}
              activities={extraActivities}
              attendanceStats={getStudentAttendanceSummary(selectedStudentForPortfolio.id)}
              riskAnalysis={getStudentRiskAnalysis(selectedStudentForPortfolio.id)}
              mentoringSessions={mentoringSessions.filter((s) => s.studentId === selectedStudentForPortfolio.id)}
              actionPlans={actionPlans.filter((p) => p.studentId === selectedStudentForPortfolio.id)}
              onClose={() => setSelectedStudentForPortfolio(null)}
            />
          </div>
        </div>
      )}

      {/* Add New Mentee / Student Modal */}
      {showAddMenteeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-indigo-600" />
                  Add New Student Under Your Mentorship
                </h3>
                <p className="text-xs text-slate-500">
                  Student will be automatically assigned to you ({currentMentor.name}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddMenteeModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddMenteeSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Arun Kumar"
                  value={newMenteeName}
                  onChange={(e) => setNewMenteeName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">University Student Number (USN) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3VC23IS125"
                  value={newMenteeUsn}
                  onChange={(e) => setNewMenteeUsn(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="student@college.edu.in"
                    value={newMenteeEmail}
                    onChange={(e) => setNewMenteeEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 81050 00000"
                    value={newMenteePhone}
                    onChange={(e) => setNewMenteePhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch</label>
                  <input
                    type="text"
                    value={newMenteeBatch}
                    onChange={(e) => setNewMenteeBatch(e.target.value)}
                    placeholder="e.g. 2024–2028"
                    className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={newMenteeSemester}
                    onChange={(e) => setNewMenteeSemester(Number(e.target.value) || 1)}
                    placeholder="1 - 8"
                    className="w-full px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    value={newMenteeSection}
                    onChange={(e) => setNewMenteeSection(e.target.value.toUpperCase())}
                    placeholder="e.g. A, B"
                    className="w-full px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent / Guardian Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Mr. S. Kumar"
                    value={newMenteeParent}
                    onChange={(e) => setNewMenteeParent(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 98450 00000"
                    value={newMenteeParentPhone}
                    onChange={(e) => setNewMenteeParentPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddMenteeModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-xs cursor-pointer"
                >
                  Create & Assign Mentee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Mentee Profile Modal */}
      {showEditMenteeModal && editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Edit className="w-5 h-5 text-blue-600" />
                  Edit Student Profile ({editingStudent.usn})
                </h3>
                <p className="text-xs text-slate-500">
                  Update student personal details, contact info, and academic standing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowEditMenteeModal(false);
                  setEditingStudent(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditStudent} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={editSemester}
                    onChange={(e) => setEditSemester(Number(e.target.value) || 1)}
                    placeholder="1 - 8"
                    className="w-full px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    value={editSection}
                    onChange={(e) => setEditSection(e.target.value.toUpperCase())}
                    placeholder="e.g. A, B"
                    className="w-full px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent Name</label>
                  <input
                    type="text"
                    value={editParentName}
                    onChange={(e) => setEditParentName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent Phone</label>
                  <input
                    type="tel"
                    value={editParentPhone}
                    onChange={(e) => setEditParentPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Login Account Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditActive(true)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      editActive
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                    Active (Can Log In)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditActive(false)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      !editActive
                        ? 'bg-rose-50 border-rose-500 text-rose-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span>
                    Deactivated (Blocked)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditMenteeModal(false);
                    setEditingStudent(null);
                  }}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-xs cursor-pointer"
                >
                  Save Profile Updates
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Enroll Student to Active Attendance Session */}
      {showAddStudentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-blue-600" />
                  Enroll Student to Session
                </h3>
                <p className="text-xs text-slate-500">
                  Add an enrolled student to this active class attendance roster by USN and Name.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddStudentModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddManualStudentToSession} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">University Seat Number (USN) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3VC23IS045"
                  value={manualStudentUsn}
                  onChange={(e) => setManualStudentUsn(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 font-mono uppercase font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={manualStudentName}
                  onChange={(e) => setManualStudentName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 font-semibold text-slate-800"
                />
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-600 space-y-1">
                <div className="flex justify-between">
                  <span>Branch:</span>
                  <span className="font-bold text-slate-800">{attBranchCustom || 'Information Science & Engineering (ISE)'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Semester / Section:</span>
                  <span className="font-bold text-slate-800">Sem {attSemesterCustom} • {attSectionCustom}</span>
                </div>
                <div className="flex justify-between">
                  <span>Batch:</span>
                  <span className="font-bold text-slate-800">{attBatchCustom}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  Enroll in Attendance Roster
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEREGISTER FACULTY MENTOR MODAL */}
      {showDeregisterModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="flex items-center gap-3 border-b border-rose-100 pb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Confirm Faculty Mentor Deregistration
                </h3>
                <p className="text-xs text-slate-500">
                  Voluntary departure and permanent profile deletion
                </p>
              </div>
            </div>

            {deregisterError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                {deregisterError}
              </div>
            )}

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200">
              <p className="font-semibold text-slate-800">
                Are you sure you want to deregister and delete your faculty mentor data?
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                <li>Your faculty login credentials (<span className="font-mono font-bold text-slate-900">{currentMentor.loginId}</span>) will be permanently deleted.</li>
                <li>Your <span className="font-bold text-slate-900">{myMentees.length}</span> assigned students will be unassigned so they can select a new faculty mentor.</li>
                <li>Your recorded counseling sessions and action plans will be wiped.</li>
                <li>You will be immediately logged out and returned to the portal landing page.</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeregistering}
                onClick={() => setShowDeregisterModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancel & Keep My Account
              </button>
              <button
                type="button"
                disabled={isDeregistering}
                onClick={async () => {
                  setIsDeregistering(true);
                  setDeregisterError('');
                  try {
                    const res = await deregisterFacultyMentor(currentMentor.id);
                    if (!res.success) {
                      setDeregisterError(res.message);
                      setIsDeregistering(false);
                    }
                  } catch (e: any) {
                    setDeregisterError(e.message || 'Failed to deregister');
                    setIsDeregistering(false);
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeregistering ? 'Deregistering...' : 'Yes, Deregister & Delete Data'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
