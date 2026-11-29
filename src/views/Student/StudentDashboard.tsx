import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  GraduationCap,
  Award,
  BookOpen,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Upload,
  ExternalLink,
  Printer,
  TrendingUp,
  User,
  Mail,
  Phone,
  Plus,
  FileText,
  ListTodo,
  Sparkles,
  Compass,
  ChevronRight,
  X,
  Tag,
  MessageSquare,
  Send,
  Lock,
  Users,
  MessageCircle,
} from 'lucide-react';
import { StudentPortfolioView } from '../../components/StudentPortfolioView';
import { ExtraActivityCategory, STANDARD_COLLEGE_DEPARTMENTS, ActivityType } from '../../types';

export const StudentDashboard: React.FC = () => {
  const {
    currentUser,
    students,
    mentors,
    departments,
    branches,
    batches,
    subjects,
    attendance,
    iaMarks,
    semesterMarks,
    extraActivities,
    mentoringSessions,
    actionPlans,
    communicationMessages,
    sendCommunicationMessage,
    submitExtraActivity,
    getStudentRiskAnalysis,
    getStudentAttendanceSummary,
    selectStudentMentor,
  } = useApp();

  // Find the student record associated with the logged in user with safe fallback
  const student = students.find((s) => s.userId === currentUser?.id || s.usn.toLowerCase() === currentUser?.loginId.toLowerCase()) || {
    id: `stud-${currentUser?.id || 'new'}`,
    userId: currentUser?.id || 'user-stud-default',
    usn: currentUser?.loginId || '3VC23IS000',
    name: currentUser?.name || 'Student',
    email: currentUser?.email || 'student@college.edu.in',
    phone: currentUser?.phone || '',
    departmentId: currentUser?.departmentId || 'dept-ise',
    branchId: 'br-ise',
    batchId: 'batch-2327',
    sectionId: 'sec-ise-a',
    semester: 4,
    mentorId: '',
    active: true,
    admissionDate: '2023-08-01',
  };
  const mentor = mentors.find(
    (m) =>
      m.id === student.mentorId ||
      (m.userId && m.userId === student.mentorId) ||
      (m.loginId && student.mentorId && m.loginId.toLowerCase() === student.mentorId.toLowerCase())
  );
  const department =
    departments.find((d) => d.id === student.departmentId || d.code.toLowerCase() === student.departmentId.toLowerCase()) ||
    STANDARD_COLLEGE_DEPARTMENTS.find((d) => d.id === student.departmentId || d.code.toLowerCase() === student.departmentId.toLowerCase());
  const mentorDepartment = mentor
    ? departments.find((d) => d.id === mentor.departmentId || d.code.toLowerCase() === mentor.departmentId.toLowerCase()) ||
      STANDARD_COLLEGE_DEPARTMENTS.find((d) => d.id === mentor.departmentId || d.code.toLowerCase() === mentor.departmentId.toLowerCase())
    : null;
  const branch = branches.find((b) => b.id === student.branchId);
  const batch = batches.find((b) => b.id === student.batchId);

  // Mentor Selection Modal state for logged-in students
  const [showMentorModal, setShowMentorModal] = useState(false);
  const [selectedMentorId, setSelectedMentorId] = useState(student.mentorId || '');
  const [mentorSaving, setMentorSaving] = useState(false);
  const [mentorFeedback, setMentorFeedback] = useState<{ type: 'success' | 'error' | ''; msg: string }>({ type: '', msg: '' });

  // Computed data
  const attendanceStats = getStudentAttendanceSummary(student.id);
  const riskAnalysis = getStudentRiskAnalysis(student.id);
  const myActivities = extraActivities.filter((a) => a.studentId === student.id);
  const mySessions = mentoringSessions.filter((s) => s.studentId === student.id);
  const myPlans = actionPlans.filter((p) => p.studentId === student.id);
  const myIaMarks = iaMarks.filter((m) => m.studentId === student.id);
  const mySemMarks = semesterMarks.filter((m) => m.studentId === student.id);

  // Tab state
  const [activeTab, setActiveTab] = useState<
    'OVERVIEW' | 'ATTENDANCE' | 'IA_MARKS' | 'SEMESTER_MARKS' | 'EXTRA_ACTIVITIES' | 'PORTFOLIO' | 'MENTORING' | 'COMMUNICATION'
  >('OVERVIEW');

  // Communication state
  const [commMode, setCommMode] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [studentPublicMsg, setStudentPublicMsg] = useState('');
  const [studentPrivateMsg, setStudentPrivateMsg] = useState('');

  // Add Extra Activity Modal state
  const [showAddActivityModal, setShowAddActivityModal] = useState(false);
  const [actTitle, setActTitle] = useState('');
  const [actEventCompetitionName, setActEventCompetitionName] = useState('');
  const [actDateOfParticipation, setActDateOfParticipation] = useState(() => new Date().toISOString().split('T')[0]);
  const [actType, setActType] = useState<ActivityType>('Technical');
  const [actEventDate, setActEventDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [actCategory, setActCategory] = useState<ExtraActivityCategory>('Technical Events');
  const [actOrganization, setActOrganization] = useState('');
  const [actDescription, setActDescription] = useState('');
  const [actProofFileName, setActProofFileName] = useState('');
  const [actProofUrl, setActProofUrl] = useState('');
  const [actProofType, setActProofType] = useState<'pdf' | 'image'>('pdf');
  const [actSubmitError, setActSubmitError] = useState('');
  const [actSubmitSuccess, setActSubmitSuccess] = useState('');
  const [isSubmittingActivity, setIsSubmittingActivity] = useState(false);

  // File upload reader for certificate/proof
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setActProofFileName(file.name);
    const isImage = file.type.startsWith('image/');
    setActProofType(isImage ? 'image' : 'pdf');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setActProofUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Submit new activity for mentor approval
  const handleAddActivitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActSubmitError('');
    setActSubmitSuccess('');

    if (!actTitle.trim()) {
      setActSubmitError('Please enter the activity title or name.');
      return;
    }
    const finalEventDate = actDateOfParticipation || actEventDate;
    if (!finalEventDate) {
      setActSubmitError('Please select the date of participation.');
      return;
    }

    setIsSubmittingActivity(true);
    try {
      submitExtraActivity({
        studentId: student.id,
        title: actTitle.trim(),
        eventCompetitionName: actEventCompetitionName.trim() || actTitle.trim(),
        dateOfParticipation: finalEventDate,
        activityType: actType,
        eventDate: finalEventDate,
        category: actCategory,
        organization: actOrganization.trim() || 'Institutional / External Host',
        issueDate: finalEventDate,
        description: actDescription.trim() || `${actCategory} participation: ${actTitle.trim()}`,
        proofUrl: actProofUrl.trim() || 'https://example.com/certificate.pdf',
        proofFileName: actProofFileName.trim() || `${actTitle.trim().replace(/\s+/g, '_')}_Certificate.pdf`,
        proofType: actProofType,
      });

      setActSubmitSuccess('Activity submitted successfully! It is now pending and visible to your faculty mentor for review and approval.');
      setTimeout(() => {
        setShowAddActivityModal(false);
        setActTitle('');
        setActEventCompetitionName('');
        setActType('Technical');
        setActEventDate(new Date().toISOString().split('T')[0]);
        setActDateOfParticipation(new Date().toISOString().split('T')[0]);
        setActCategory('Technical Events');
        setActOrganization('');
        setActDescription('');
        setActProofFileName('');
        setActProofUrl('');
        setActSubmitSuccess('');
        setIsSubmittingActivity(false);
      }, 1200);
    } catch (err: any) {
      setActSubmitError(err.message || 'Failed to submit activity.');
      setIsSubmittingActivity(false);
    }
  };

  // Student Communication Handlers
  const handleStudentSendPublicMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentPublicMsg.trim() || !student.mentorId) return;
    sendCommunicationMessage({
      mentorId: student.mentorId,
      senderId: student.id,
      senderName: student.name,
      senderRole: 'STUDENT',
      type: 'PUBLIC',
      content: studentPublicMsg.trim(),
    });
    setStudentPublicMsg('');
  };

  const handleStudentSendPrivateMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentPrivateMsg.trim() || !student.mentorId) return;
    sendCommunicationMessage({
      mentorId: student.mentorId,
      studentId: student.id,
      senderId: student.id,
      senderName: student.name,
      senderRole: 'STUDENT',
      type: 'PRIVATE',
      content: studentPrivateMsg.trim(),
    });
    setStudentPrivateMsg('');
  };

  // Filtered messages for this student
  const mentorGroupPublicMessages = communicationMessages.filter(
    (m) => student.mentorId && m.mentorId === student.mentorId && m.type === 'PUBLIC'
  );
  const studentPrivateMessages = communicationMessages.filter(
    (m) =>
      student.mentorId &&
      m.mentorId === student.mentorId &&
      m.type === 'PRIVATE' &&
      m.studentId === student.id
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Student Welcome Header Card */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-950/20 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-indigo-700/40">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 px-2.5 py-0.5 rounded">
              USN: {student.usn}
            </span>
            <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-semibold px-2 py-0.5 rounded">
              Sem {student.semester} • Section {student.sectionId.includes('b') ? 'B' : 'A'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome, {student.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 font-medium max-w-xl">
            Department of {department?.name} ({department?.code}) • Batch {batch?.name || '2023–2027'}
          </p>
        </div>

        {/* Assigned Mentor Card */}
        <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/15 min-w-[280px] text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-indigo-200 uppercase tracking-wider font-semibold text-[10px]">
              Assigned Faculty Mentor
            </span>
            {mentor ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            )}
          </div>
          {mentor ? (
            <>
              <p className="text-sm font-bold text-white">{mentor.name}</p>
              <p className="text-slate-300 text-[11px] font-medium">
                {mentor.designation} • Dept. of {mentorDepartment?.name || mentorDepartment?.code || 'Engineering'}
              </p>
              <div className="pt-1.5 border-t border-white/10 text-slate-300 flex items-center justify-between gap-1.5 text-[11px]">
                <span className="flex items-center gap-1.5 truncate">
                  <Mail className="w-3 h-3 text-indigo-300 shrink-0" /> {mentor.email}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMentorId(mentor.id);
                    setMentorFeedback({ type: '', msg: '' });
                    setShowMentorModal(true);
                  }}
                  className="text-indigo-300 hover:text-white underline font-semibold text-[11px] shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-amber-300">No Mentor Assigned</p>
              <p className="text-slate-300 text-[11px]">Select your appointed faculty mentor.</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedMentorId('');
                  setMentorFeedback({ type: '', msg: '' });
                  setShowMentorModal(true);
                }}
                className="w-full mt-1.5 py-1.5 px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Select Faculty Mentor
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mentor Assignment Alert Banner if no mentor is linked */}
      {!mentor && (
        <div className="bg-linear-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-400/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-800 border border-amber-400/40 shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                Action Required: Select Your Faculty Mentor
              </h3>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                You haven&apos;t linked a faculty mentor to your profile yet. Once you select your mentor, they will be able to review your attendance, internal assessments, and conduct official mentoring sessions with you.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedMentorId('');
              setMentorFeedback({ type: '', msg: '' });
              setShowMentorModal(true);
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            Select Mentor Now
          </button>
        </div>
      )}

      {/* Tabs navigation (Section 18) */}
      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'OVERVIEW' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Overview & Stats
        </button>
        <button
          onClick={() => setActiveTab('ATTENDANCE')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'ATTENDANCE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Attendance ({attendanceStats.overallPercentage}%)
        </button>
        <button
          onClick={() => setActiveTab('IA_MARKS')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'IA_MARKS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My IA Marks
        </button>
        <button
          onClick={() => setActiveTab('SEMESTER_MARKS')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'SEMESTER_MARKS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Semester Grades
        </button>
        <button
          onClick={() => setActiveTab('EXTRA_ACTIVITIES')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'EXTRA_ACTIVITIES' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Extra Activities & Certifications ({myActivities.length})
        </button>
        <button
          onClick={() => setActiveTab('PORTFOLIO')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'PORTFOLIO' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Digital Portfolio (Printable)
        </button>
        <button
          onClick={() => setActiveTab('MENTORING')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'MENTORING' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Mentoring Sessions & Action Plans
        </button>
        <button
          onClick={() => setActiveTab('COMMUNICATION')}
          className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'COMMUNICATION' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
          Communication
        </button>
      </div>

      {/* 1. OVERVIEW & STATS */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Academic Journey Explorer Banner */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-600" />
                  Explore Your Academic Passport & Features
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Access your daily attendance records, IA test performance, verified e-portfolio, and mentor advice.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full">
                  Semester {student.semester} of 8 ({(student.semester / 8 * 100).toFixed(0)}% Degree Path)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('ATTENDANCE')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 text-left transition-all cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
                  <Calendar className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">
                  Daily Attendance Log
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  {attendanceStats.overallPercentage}% current attendance across all subjects.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('IA_MARKS')}
                className="p-4 rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50/40 text-left transition-all cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 group-hover:text-purple-700">
                  CIE & IA Marks
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Review IA1, IA2, IA3 test scores and assignments.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('PORTFOLIO')}
                className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-left transition-all cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 group-hover:text-indigo-700">
                  Digital e-Portfolio
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Complete printable portfolio with verified achievements.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('MENTORING')}
                className="p-4 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 text-left transition-all cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
                  <FileText className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 group-hover:text-amber-700">
                  Faculty Counseling
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  {mySessions.length} sessions logged by your faculty mentor.
                </p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Overall Attendance</span>
              <p className={`text-3xl font-extrabold mt-1 ${attendanceStats.overallPercentage >= 75 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {attendanceStats.overallPercentage}%
              </p>
              <span className="text-[11px] text-slate-400">VTU Minimum Requirement: 75%</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Internal Assessment Avg</span>
              <p className="text-3xl font-extrabold text-indigo-700 mt-1">
                {riskAnalysis.iaAverage}%
              </p>
              <span className="text-[11px] text-slate-400">Trend: {riskAnalysis.trend}</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Risk Status</span>
              <p className={`text-xl font-extrabold mt-2 ${
                riskAnalysis.riskLevel === 'GREEN'
                  ? 'text-emerald-700'
                  : riskAnalysis.riskLevel === 'YELLOW'
                  ? 'text-amber-700'
                  : 'text-rose-700'
              }`}>
                {riskAnalysis.riskLevel === 'GREEN' ? 'Good Standing' : riskAnalysis.riskLevel === 'YELLOW' ? 'Needs Monitoring' : 'Intervention Needed'}
              </p>
              <span className="text-[11px] text-slate-400">Continuously computed</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Verified Achievements</span>
              <p className="text-3xl font-extrabold text-slate-800 mt-1">
                {myActivities.filter((a) => a.status === 'Approved').length}
              </p>
              <span className="text-[11px] text-emerald-600 font-medium">Added to Portfolio</span>
            </div>
          </div>

          {/* Low attendance warning if < 75% */}
          {attendanceStats.overallPercentage < 75 && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <h3 className="font-bold text-rose-900">Attendance Compliance Shortage Alert</h3>
                <p className="text-rose-700 mt-0.5">
                  Your overall attendance is currently {attendanceStats.overallPercentage}%, which is below the VTU mandatory 75% threshold. Please meet your mentor {mentor?.name} to discuss compensatory classes and attendance improvement.
                </p>
              </div>
            </div>
          )}

          {/* Quick Subject breakdown */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">Enrolled 4th Semester Subjects & Attendance</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {attendanceStats.subjects.map((sub) => (
                <div key={sub.subjectId} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-bold text-indigo-700">{sub.code}</span>
                    <h4 className="font-semibold text-slate-900 mt-0.5">{sub.name}</h4>
                    <span className="text-slate-400 text-[11px]">
                      Attended: {sub.attended} of {sub.total} classes
                    </span>
                  </div>
                  <div className="text-right">
                    <span className={`text-base font-bold ${sub.percentage >= 75 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {sub.percentage}%
                    </span>
                    <span className={`block text-[10px] font-semibold ${sub.percentage >= 75 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {sub.percentage >= 75 ? 'Safe' : 'Shortage'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. ATTENDANCE BREAKDOWN */}
      {activeTab === 'ATTENDANCE' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Subject-wise Class Attendance Records</h2>
              <p className="text-xs text-slate-500">
                Official attendance records recorded by course instructors
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Course Code</th>
                    <th className="px-6 py-3">Course Name</th>
                    <th className="px-6 py-3 text-center">Conducted Classes</th>
                    <th className="px-6 py-3 text-center">Attended Classes</th>
                    <th className="px-6 py-3 text-center">Attendance %</th>
                    <th className="px-6 py-3 text-center">Eligibility Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendanceStats.subjects.map((sub) => (
                    <tr key={sub.subjectId} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-mono font-bold text-indigo-700">{sub.code}</td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">{sub.name}</td>
                      <td className="px-6 py-3.5 text-center font-bold text-slate-800">{sub.total}</td>
                      <td className="px-6 py-3.5 text-center font-bold text-slate-800">{sub.attended}</td>
                      <td className="px-6 py-3.5 text-center font-bold">
                        <span className={sub.percentage >= 75 ? 'text-emerald-700' : 'text-rose-600'}>
                          {sub.percentage}%
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          sub.percentage >= 75 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {sub.percentage >= 75 ? 'ELIGIBLE' : 'ATTENDANCE SHORTAGE'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. IA MARKS */}
      {activeTab === 'IA_MARKS' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Current Semester Internal Assessment Marks</h2>
              <p className="text-xs text-slate-500">Official continuous evaluation marks recorded by faculty</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Subject</th>
                    <th className="px-6 py-3 text-center">IA 1 (Max 30)</th>
                    <th className="px-6 py-3 text-center">IA 2 (Max 30)</th>
                    <th className="px-6 py-3 text-center">IA 3 (Max 30)</th>
                    <th className="px-6 py-3 text-center">Assignment (Max 20)</th>
                    <th className="px-6 py-3 text-center">Final Best of Avg (50)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {myIaMarks.map((m) => {
                    const subj = subjects.find((s) => s.id === m.subjectId);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-sans font-semibold text-slate-900">
                          {subj?.code} - {subj?.name}
                        </td>
                        <td className="px-6 py-3.5 text-center text-slate-800 font-bold">{m.ia1}</td>
                        <td className="px-6 py-3.5 text-center text-slate-800 font-bold">{m.ia2}</td>
                        <td className="px-6 py-3.5 text-center text-slate-800 font-bold">{m.ia3}</td>
                        <td className="px-6 py-3.5 text-center text-slate-800 font-bold">{m.assignment}</td>
                        <td className="px-6 py-3.5 text-center text-xs font-bold text-indigo-700">
                          {m.bestOfAverage}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. SEMESTER GRADES */}
      {activeTab === 'SEMESTER_MARKS' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">University Semester Academic Performance</h2>
              <p className="text-xs text-slate-500">Official semester grade sheet and SGPA computation</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Subject</th>
                    <th className="px-6 py-3 text-center">Credits</th>
                    <th className="px-6 py-3 text-center">CIE (Internal)</th>
                    <th className="px-6 py-3 text-center">SEE (External)</th>
                    <th className="px-6 py-3 text-center">Total (150)</th>
                    <th className="px-6 py-3 text-center">Letter Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {mySemMarks.map((rec) => {
                    const subj = subjects.find((s) => s.id === rec.subjectId);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3 font-semibold text-slate-900">
                          {subj?.code} - {subj?.name}
                        </td>
                        <td className="px-6 py-3 text-center font-bold text-slate-700">{rec.credits}</td>
                        <td className="px-6 py-3 text-center font-mono text-slate-700">{rec.internalMarks}</td>
                        <td className="px-6 py-3 text-center font-mono text-slate-700">{rec.externalMarks}</td>
                        <td className="px-6 py-3 text-center font-mono font-bold text-slate-900">{rec.totalMarks}</td>
                        <td className="px-6 py-3 text-center font-bold text-indigo-700">{rec.grade}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. EXTRA ACTIVITIES (Section 20 & 21) */}
      {/* Flow: Student -> Add Activity -> Certificate/Proof Upload -> Submit -> Pending Verification */}
      {activeTab === 'EXTRA_ACTIVITIES' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                    <Award className="w-5 h-5" />
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">Extracurricular Achievements & Certifications</h2>
                </div>
                <p className="text-xs text-slate-500 mt-1 max-w-2xl">
                  Add your technical and non-technical activities, hackathons, workshops, and certifications. Once submitted, they are immediately visible to your faculty mentor for review and official approval into your student e-portfolio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActSubmitError('');
                  setActSubmitSuccess('');
                  setShowAddActivityModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Activity / Certificate</span>
              </button>
            </div>

            {/* Mentor Approval Guidance Notice */}
            <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900 gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Mentor Verification Workflow:</strong> Submissions are categorized as <strong>Technical</strong> or <strong>Non-Technical</strong> with their <strong>Date of Event</strong>, and are routed to your assigned mentor ({mentor?.name || 'Assigned Faculty Mentor'}) for approval.
                </span>
              </div>
              <span className="hidden md:inline-flex text-[10px] uppercase font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200 shrink-0">
                Live Verification
              </span>
            </div>

            {/* Activities List */}
            <div className="space-y-3.5">
              {myActivities.length === 0 ? (
                <div className="p-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-slate-600 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">No Extra Activities Added Yet</h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                      You haven&apos;t submitted any achievements or certificates yet. Add your technical hackathons, workshops, online certifications, or sports and cultural achievements below.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActSubmitError('');
                      setActSubmitSuccess('');
                      setShowAddActivityModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Your First Activity</span>
                  </button>
                </div>
              ) : (
                myActivities.map((act) => (
                  <div
                    key={act.id}
                    className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-sm transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Type Badge: Technical vs Non-Technical */}
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full border ${
                              act.activityType === 'Technical'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-purple-50 text-purple-800 border-purple-200'
                            }`}
                          >
                            {act.activityType || 'Technical'}
                          </span>

                          {/* Category Badge */}
                          <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                            {act.category}
                          </span>

                          {/* Date of Participation */}
                          <span className="text-xs font-medium text-slate-500 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            Date: <strong className="text-slate-700">{act.dateOfParticipation || act.eventDate || act.issueDate}</strong>
                          </span>
                        </div>

                        <h4 className="font-bold text-slate-900 text-base">{act.title}</h4>
                        {act.eventCompetitionName && (
                          <p className="text-xs text-indigo-700 font-semibold">
                            Event / Competition: {act.eventCompetitionName}
                          </p>
                        )}
                        <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                          <span>
                            Organized by: <strong className="text-slate-700">{act.organization}</strong>
                          </span>
                          <span>Submitted: {act.submittedAt}</span>
                          {act.proofFileName && (
                            <a
                              href={act.proofUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold"
                            >
                              <ExternalLink className="w-3 h-3" /> {act.proofFileName}
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Approval Status Badge & Mentor Remarks */}
                      <div className="text-left sm:text-right shrink-0 space-y-1">
                        <span
                          className={`inline-flex px-3 py-1 rounded-lg text-xs font-bold border ${
                            act.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : act.status === 'Rejected'
                              ? 'bg-rose-50 text-rose-800 border-rose-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                          }`}
                        >
                          {act.status === 'Approved' && '✓ Verified'}
                          {act.status === 'Rejected' && '✕ Rejected'}
                          {act.status === 'Pending' && '⏳ Pending Verification'}
                        </span>

                        {act.status === 'Pending' && (
                          <p className="text-[10px] text-slate-500">
                            Awaiting verification from {mentor?.name || 'mentor'}
                          </p>
                        )}

                        {act.mentorRemarks && (
                          <div className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200 mt-1 max-w-[260px] text-left">
                            <span className="font-bold text-slate-800 block text-[11px] uppercase tracking-wider">
                              Mentor Remarks:
                            </span>
                            <p className="mt-0.5 text-slate-700">{act.mentorRemarks}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. DIGITAL PORTFOLIO (Section 30) */}
      {activeTab === 'PORTFOLIO' && (
        <StudentPortfolioView
          student={student}
          mentor={mentor}
          department={department}
          branch={branch}
          batch={batch}
          activities={extraActivities}
          attendanceStats={attendanceStats}
          riskAnalysis={riskAnalysis}
          mentoringSessions={mySessions}
          actionPlans={myPlans}
        />
      )}

      {/* 7. MENTORING SESSIONS & ACTION PLANS (Section 23 & 24) */}
      {activeTab === 'MENTORING' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Mentoring Sessions History */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" /> Recorded Mentoring Sessions
              </h3>
              {mySessions.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No mentoring sessions recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {mySessions.map((s) => (
                    <div key={s.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5">
                      <div className="flex justify-between font-semibold text-slate-800">
                        <span>Date: {s.date}</span>
                        <span className="text-indigo-600 font-normal">Next: {s.followUpDate}</span>
                      </div>
                      <p className="text-slate-800"><strong>Discussion:</strong> {s.discussion}</p>
                      {s.advice && <p className="text-slate-600 italic"><strong>Advice:</strong> {s.advice}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Plans */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-indigo-600" /> Developmental Action Plans
              </h3>
              {myPlans.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No assigned action plans. Good standing!</p>
              ) : (
                <div className="space-y-3">
                  {myPlans.map((p) => (
                    <div key={p.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="font-bold text-rose-800">Target: {p.targetDate}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          {p.status}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900">Problem: {p.problem}</p>
                      <p className="text-slate-700">Action: {p.action}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. MENTOR-MENTEE COMMUNICATION SYSTEM (PUBLIC & PRIVATE) */}
      {activeTab === 'COMMUNICATION' && (
        <div className="space-y-6">
          {/* Assigned Mentor Header or Warning */}
          {!student.mentorId || !mentor ? (
            <div className="p-8 bg-amber-50 border border-amber-300 rounded-2xl text-amber-900 text-center space-y-3">
              <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-700">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-amber-950">Faculty Mentor Not Assigned</h3>
              <p className="text-xs text-amber-800 max-w-md mx-auto">
                You must have an assigned faculty mentor to participate in public announcements and private 1-on-1 communication. Please select your mentor or wait for your mentor to register your credentials.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedMentorId('');
                  setMentorFeedback({ type: '', msg: '' });
                  setShowMentorModal(true);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Select Faculty Mentor
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Header with Mentor Profile Card */}
              <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 bg-indigo-500/20 border border-indigo-400/30 rounded-lg text-indigo-300">
                      <MessageSquare className="w-5 h-5" />
                    </span>
                    <h2 className="text-lg font-extrabold tracking-tight">Mentor–Mentee Communication Hub</h2>
                  </div>
                  <p className="text-xs text-slate-300">
                    Two-way messaging channel with your assigned faculty mentor: <strong className="text-white">{mentor.name}</strong> ({mentorDepartment?.name || mentor.departmentId})
                  </p>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-3.5 py-2 rounded-xl text-xs backdrop-blur-xs border border-white/10">
                  <Mail className="w-4 h-4 text-indigo-300" />
                  <span className="text-slate-200">{mentor.email}</span>
                </div>
              </div>

              {/* Mode Switcher: Public Group vs Private 1-on-1 */}
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCommMode('PUBLIC')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                      commMode === 'PUBLIC'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Public Group Announcements</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      commMode === 'PUBLIC' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {mentorGroupPublicMessages.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommMode('PRIVATE')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                      commMode === 'PRIVATE'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    <span>Private 1-on-1 with Mentor</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      commMode === 'PRIVATE' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {studentPrivateMessages.length}
                    </span>
                  </button>
                </div>

                <div className="text-[11px] text-slate-500 font-medium">
                  {commMode === 'PUBLIC'
                    ? '📢 Visible to all mentees assigned to Prof. ' + mentor.name
                    : '🔒 Confidential: Strictly between you and Prof. ' + mentor.name}
                </div>
              </div>

              {/* Chat View Area */}
              <div className="p-6 space-y-6">
                {commMode === 'PUBLIC' ? (
                  /* PUBLIC GROUP CHANNEL */
                  <div className="space-y-4">
                    <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-blue-700 shrink-0" />
                      <div>
                        <strong>Public Mentor Group Channel:</strong> Announcements and common discussions posted here are visible to all students under Prof. {mentor.name}.
                      </div>
                    </div>

                    {/* Messages List */}
                    <div className="space-y-3 min-h-[220px] max-h-[420px] overflow-y-auto p-4 bg-slate-50/80 rounded-xl border border-slate-200">
                      {mentorGroupPublicMessages.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 text-xs">
                          <MessageCircle className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                          <p className="font-semibold text-slate-600">No group announcements posted yet</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Faculty announcements or peer discussions will appear here.</p>
                        </div>
                      ) : (
                        mentorGroupPublicMessages.map((msg) => {
                          const isFromMentor = msg.senderRole === 'FACULTY_MENTOR';
                          const isFromMe = msg.senderId === student.id;
                          return (
                            <div
                              key={msg.id}
                              className={`p-4 rounded-xl border transition-all ${
                                isFromMentor
                                  ? 'bg-indigo-50/80 border-indigo-200 ml-0 mr-auto max-w-2xl'
                                  : isFromMe
                                  ? 'bg-white border-blue-200 ml-auto mr-0 max-w-2xl shadow-xs'
                                  : 'bg-white border-slate-200 ml-0 mr-auto max-w-2xl'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-4 mb-1.5 pb-1 border-b border-slate-200/60">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${
                                      isFromMentor
                                        ? 'bg-indigo-600 text-white'
                                        : isFromMe
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {isFromMentor ? 'Faculty Mentor' : isFromMe ? 'You (Student)' : 'Fellow Mentee'}
                                  </span>
                                  <span className="font-bold text-slate-900 text-xs">
                                    {isFromMentor ? `Prof. ${msg.senderName}` : msg.senderName}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400">
                                  {new Date(msg.timestamp).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Send Public Message Input */}
                    <form onSubmit={handleStudentSendPublicMsg} className="flex gap-2">
                      <input
                        type="text"
                        value={studentPublicMsg}
                        onChange={(e) => setStudentPublicMsg(e.target.value)}
                        placeholder="Reply or post an inquiry to your mentor group..."
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-xs text-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={!studentPublicMsg.trim()}
                        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-40 flex items-center gap-2 cursor-pointer shadow-sm"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </button>
                    </form>
                  </div>
                ) : (
                  /* PRIVATE 1-ON-1 CHANNEL */
                  <div className="space-y-4">
                    <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-center gap-2.5">
                      <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
                      <div>
                        <strong>Confidential 1-on-1 Channel:</strong> Messages exchanged here are strictly private between you and Prof. {mentor.name}. Other students cannot view this thread.
                      </div>
                    </div>

                    {/* Private Messages List */}
                    <div className="space-y-3 min-h-[220px] max-h-[420px] overflow-y-auto p-4 bg-slate-50/80 rounded-xl border border-slate-200">
                      {studentPrivateMessages.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 text-xs">
                          <Lock className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                          <p className="font-semibold text-slate-600">No private messages exchanged yet</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Send a confidential note, academic query, or personal guidance request to your mentor.</p>
                        </div>
                      ) : (
                        studentPrivateMessages.map((msg) => {
                          const isFromMentor = msg.senderRole === 'FACULTY_MENTOR';
                          const isFromMe = msg.senderId === student.id;
                          return (
                            <div
                              key={msg.id}
                              className={`p-4 rounded-xl border transition-all ${
                                isFromMentor
                                  ? 'bg-white border-indigo-200 ml-0 mr-auto max-w-xl'
                                  : 'bg-emerald-50/80 border-emerald-200 ml-auto mr-0 max-w-xl shadow-xs'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-4 mb-1.5 pb-1 border-b border-slate-200/60">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${
                                      isFromMentor ? 'bg-indigo-600 text-white' : 'bg-emerald-700 text-white'
                                    }`}
                                  >
                                    {isFromMentor ? 'Faculty Mentor' : 'You (Student)'}
                                  </span>
                                  <span className="font-bold text-slate-900 text-xs">
                                    {isFromMentor ? `Prof. ${msg.senderName}` : 'You'}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400">
                                  {new Date(msg.timestamp).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Send Private Message Input */}
                    <form onSubmit={handleStudentSendPrivateMsg} className="flex gap-2">
                      <input
                        type="text"
                        value={studentPrivateMsg}
                        onChange={(e) => setStudentPrivateMsg(e.target.value)}
                        placeholder={`Send private confidential message to Prof. ${mentor.name}...`}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-xs text-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={!studentPrivateMsg.trim()}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-40 flex items-center gap-2 cursor-pointer shadow-sm"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Private</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mentor Selection / Reassignment Modal */}
      {showMentorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-linear-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-600/30 border border-indigo-400/30 rounded-xl text-indigo-300">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Select Faculty Mentor</h3>
                  <p className="text-xs text-indigo-200">
                    Choose the faculty member appointed to guide your academic progression
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMentorModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 text-xs">
              {mentorFeedback.msg && (
                <div
                  className={`p-3 rounded-xl border flex items-center gap-2 ${
                    mentorFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-rose-50 text-rose-900 border-rose-300'
                  }`}
                >
                  {mentorFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{mentorFeedback.msg}</span>
                </div>
              )}

              {mentors.length === 0 ? (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    No Registered Mentors in System
                  </div>
                  <p className="text-xs leading-relaxed text-amber-800">
                    No faculty mentors have created accounts yet. Please ask your mentor to create an account first on the portal login page under <strong>&quot;Create an Account &rarr; Faculty Mentor&quot;</strong>.
                  </p>
                  <p className="text-xs text-amber-800">
                    As soon as your mentor signs up, their profile will be listed here immediately.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                      Registered Faculty Mentors ({mentors.length})
                    </label>
                    <p className="text-slate-500 text-[11px]">
                      Click to select the mentor assigned to you:
                    </p>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {mentors.map((m) => {
                      const dept = departments.find((d) => d.id === m.departmentId);
                      const isSelected = selectedMentorId === m.id;
                      const count = students.filter(
                        (s) =>
                          s.mentorId === m.id ||
                          s.mentorId === m.userId ||
                          (m.loginId && s.mentorId?.toLowerCase() === m.loginId.toLowerCase())
                      ).length;
                      const isFull = count >= 10 && student.mentorId !== m.id;
                      return (
                        <div
                          key={m.id}
                          onClick={() => {
                            if (!isFull) setSelectedMentorId(m.id);
                          }}
                          className={`p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                            isFull
                              ? 'opacity-50 bg-slate-100 border-slate-200 cursor-not-allowed'
                              : isSelected
                              ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-500/20 cursor-pointer'
                              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 cursor-pointer'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 text-xs">{m.name}</span>
                              <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                                {m.designation}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isFull ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                                {count}/10 Mentees {isFull ? '(FULL)' : ''}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600">
                              Dept: {dept?.name || dept?.code || 'General'}
                            </p>
                            <p className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" /> {m.email}
                            </p>
                          </div>
                          <div className="shrink-0">
                            <div
                              className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                                isSelected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300'
                              }`}
                            >
                              {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowMentorModal(false)}
                className="px-4 py-2 text-slate-600 hover:text-slate-900 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
              {mentors.length > 0 && (
                <button
                  type="button"
                  disabled={mentorSaving || !selectedMentorId}
                  onClick={async () => {
                    if (!selectedMentorId) return;
                    setMentorSaving(true);
                    setMentorFeedback({ type: '', msg: '' });
                    try {
                      const res = await selectStudentMentor(student.id, selectedMentorId);
                      if (res.success) {
                        setMentorFeedback({ type: 'success', msg: res.message });
                        setTimeout(() => {
                          setShowMentorModal(false);
                        }, 1200);
                      } else {
                        setMentorFeedback({ type: 'error', msg: res.message });
                      }
                    } catch (e: any) {
                      setMentorFeedback({ type: 'error', msg: e.message || 'Failed to update mentor' });
                    } finally {
                      setMentorSaving(false);
                    }
                  }}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{mentorSaving ? 'Saving...' : 'Confirm Faculty Mentor'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD EXTRA ACTIVITY & CERTIFICATION MODAL (User Request) */}
      {showAddActivityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden my-8 animate-fade-in text-slate-900">
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-white/10 rounded-lg text-indigo-300">
                    <Award className="w-5 h-5" />
                  </span>
                  <h3 className="text-lg font-extrabold tracking-tight">Add Extra Activity & Certification</h3>
                </div>
                <p className="text-xs text-slate-300 max-w-md">
                  Submit details of your technical or non-technical achievement. Once submitted, it will be immediately visible to your mentor for review and approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddActivityModal(false)}
                className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleAddActivitySubmit} className="p-6 space-y-4 text-xs">
              {/* Feedback messages */}
              {actSubmitError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{actSubmitError}</span>
                </div>
              )}

              {actSubmitSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{actSubmitSuccess}</span>
                </div>
              )}

              {/* Activity Name */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                  Activity Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual Inter-College Technical Symposium / State Level Badminton"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-medium text-slate-900 text-xs"
                />
              </div>

              {/* Event / Competition Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                    Event / Competition Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. VTU Yuva Fest 2026 / Smart India Hackathon"
                    value={actEventCompetitionName}
                    onChange={(e) => setActEventCompetitionName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-medium text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                    Activity Category *
                  </label>
                  <select
                    value={actCategory}
                    onChange={(e) => setActCategory(e.target.value as ExtraActivityCategory)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-semibold text-slate-900 text-xs cursor-pointer"
                  >
                    <option value="Sports">Sports</option>
                    <option value="Cultural Activities">Cultural Activities</option>
                    <option value="Technical Events">Technical Events</option>
                    <option value="Workshops">Workshops</option>
                    <option value="Seminars">Seminars</option>
                    <option value="Competitions">Competitions</option>
                    <option value="Volunteering">Volunteering</option>
                    <option value="Certification">Certification</option>
                    <option value="Hackathon">Hackathon</option>
                    <option value="Internship">Internship</option>
                    <option value="Online Course">Online Course</option>
                    <option value="Paper Presentation">Paper Presentation</option>
                    <option value="Project">Project Exhibition</option>
                    <option value="Other Activities">Other Activities</option>
                  </select>
                </div>
              </div>

              {/* Date of Participation & Activity Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                    Date of Participation *
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      required
                      value={actDateOfParticipation}
                      onChange={(e) => {
                        setActDateOfParticipation(e.target.value);
                        setActEventDate(e.target.value);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-semibold text-slate-900 text-xs cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                    Type of Activity *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setActType('Technical')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        actType === 'Technical'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Technical</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActType('Non-Technical')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        actType === 'Non-Technical'
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>Non-Technical</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Organizing Body / Host */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                  Organizing Body / Platform / Institution *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VTU Belagavi, IEEE Student Branch, AWS, IIT Bombay, Coursera"
                  value={actOrganization}
                  onChange={(e) => setActOrganization(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-medium text-slate-900"
                />
              </div>

              {/* Description & Accomplishments */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                  Description & Key Learnings
                </label>
                <textarea
                  rows={2}
                  placeholder="Briefly describe what you built, learned, or the rank/prize achieved..."
                  value={actDescription}
                  onChange={(e) => setActDescription(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-medium text-slate-900"
                />
              </div>

              {/* Certificate / Proof Document Upload */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px]">
                  Certificate / Proof of Participation
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50 rounded-xl text-slate-700 font-bold text-xs cursor-pointer shadow-2xs transition-all">
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Upload Document File</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {actProofFileName ? (
                    <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                      {actProofFileName}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">PDF, PNG, JPG (Certificate file)</span>
                  )}
                </div>

                {/* Optional online link */}
                <div className="pt-2">
                  <input
                    type="url"
                    placeholder="Or enter public credential verification URL (optional)"
                    value={actProofUrl}
                    onChange={(e) => setActProofUrl(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-800"
                  />
                </div>
              </div>

              {/* Routing Notice */}
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-[11px] flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-amber-700" />
                <span>
                  After submission, this activity will have <strong>Pending</strong> status and will appear in your faculty mentor&apos;s verification queue.
                </span>
              </div>

              {/* Modal Footer Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmittingActivity}
                  onClick={() => setShowAddActivityModal(false)}
                  className="px-4 py-2.5 text-slate-600 hover:bg-slate-100 font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingActivity}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isSubmittingActivity ? 'Submitting...' : 'Submit for Mentor Approval'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
