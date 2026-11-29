import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Users,
  GraduationCap,
  Briefcase,
  FileSpreadsheet,
  Plus,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertTriangle,
  UserPlus,
  RefreshCw,
  Layers,
  ArrowRight,
  ShieldCheck,
  Check,
  Mail,
  Phone,
} from 'lucide-react';
import { SmartExcelModal } from '../../components/SmartExcelModal';
import { StudentPortfolioView } from '../../components/StudentPortfolioView';
import { Student, Mentor } from '../../types';

export const DeptAdminDashboard: React.FC = () => {
  const {
    currentUser,
    departments,
    branches,
    batches,
    sections,
    subjects,
    students,
    mentors,
    extraActivities,
    mentoringSessions,
    actionPlans,
    auditLogs,
    addMentor,
    updateMentor,
    toggleMentorStatus,
    importMentors,
    addStudent,
    updateStudent,
    toggleStudentStatus,
    importStudents,
    assignMentees,
    removeMentee,
    reassignMentee,
    getStudentRiskAnalysis,
    getStudentAttendanceSummary,
  } = useApp();

  // Section 7: Department Admin can access only their department with safe fallback
  const currentDeptId = currentUser?.departmentId || 'dept-ise';
  const dept = departments.find((d) => d.id === currentDeptId) || departments[0] || {
    id: 'dept-ise',
    name: 'Information Science & Engineering',
    code: 'ISE',
    active: true,
    createdAt: '2020-01-01',
  };

  const deptMentors = mentors.filter((m) => m.departmentId === currentDeptId);
  const deptStudents = students.filter((s) => s.departmentId === currentDeptId);
  const deptBatches = batches.filter((b) => {
    const br = branches.find((branch) => branch.id === b.branchId);
    return br?.departmentId === currentDeptId;
  });

  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'MENTORS' | 'STUDENTS' | 'ASSIGNMENTS' | 'AUDIT_LOGS'>('DASHBOARD');

  // Modals & Excel Import state
  const [showMentorExcelModal, setShowMentorExcelModal] = useState(false);
  const [showStudentExcelModal, setShowStudentExcelModal] = useState(false);
  const [showAddMentorModal, setShowAddMentorModal] = useState(false);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [selectedStudentForPortfolio, setSelectedStudentForPortfolio] = useState<Student | null>(null);

  // Mentor form
  const [newMentorName, setNewMentorName] = useState('');
  const [newMentorLoginId, setNewMentorLoginId] = useState('');
  const [newMentorEmail, setNewMentorEmail] = useState('');
  const [newMentorPhone, setNewMentorPhone] = useState('');
  const [newMentorDesig, setNewMentorDesig] = useState('Assistant Professor');
  const [newMentorMax, setNewMentorMax] = useState(20);

  // Student form
  const [newStudUsn, setNewStudUsn] = useState('');
  const [newStudName, setNewStudName] = useState('');
  const [newStudEmail, setNewStudEmail] = useState('');
  const [newStudPhone, setNewStudPhone] = useState('');
  const [newStudBatch, setNewStudBatch] = useState(deptBatches[0]?.id || 'batch-2327');
  const [newStudSection, setNewStudSection] = useState('sec-ise-a');
  const [newStudSemester, setNewStudSemester] = useState(4);
  const [newStudParent, setNewStudParent] = useState('');
  const [newStudParentPhone, setNewStudParentPhone] = useState('');
  const [newStudMentor, setNewStudMentor] = useState('');

  // Search & filter
  const [studentSearch, setStudentSearch] = useState('');
  const [studentRiskFilter, setStudentRiskFilter] = useState('ALL');
  const [studentBatchFilter, setStudentBatchFilter] = useState('ALL');

  // Assignment selection state (Section 11)
  const [selectedMentorForAssignment, setSelectedMentorForAssignment] = useState<string>(deptMentors[0]?.id || '');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Filtered students
  const filteredStudents = deptStudents.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.usn.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(studentSearch.toLowerCase());

    const analysis = getStudentRiskAnalysis(s.id);
    const matchesRisk = studentRiskFilter === 'ALL' || analysis.riskLevel === studentRiskFilter;
    const matchesBatch = studentBatchFilter === 'ALL' || s.batchId === studentBatchFilter;

    return matchesSearch && matchesRisk && matchesBatch;
  });

  const handleCreateMentor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMentorName || !newMentorLoginId || !newMentorEmail) return;

    addMentor({
      name: newMentorName.trim(),
      loginId: newMentorLoginId.trim(),
      email: newMentorEmail.trim(),
      phone: newMentorPhone.trim() || '+91 94481 00000',
      departmentId: currentDeptId,
      designation: newMentorDesig,
      maxMentees: Number(newMentorMax) || 20,
    });

    setNewMentorName('');
    setNewMentorLoginId('');
    setNewMentorEmail('');
    setNewMentorPhone('');
    setShowAddMentorModal(false);
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudUsn || !newStudName) return;

    addStudent({
      usn: newStudUsn.trim().toUpperCase(),
      name: newStudName.trim(),
      email: newStudEmail.trim() || `${newStudUsn.toLowerCase()}@college.edu.in`,
      phone: newStudPhone.trim() || '+91 81050 00000',
      departmentId: currentDeptId,
      branchId: branches.find((b) => b.departmentId === currentDeptId)?.id || 'br-ise',
      batchId: newStudBatch,
      sectionId: newStudSection,
      semester: Number(newStudSemester) || 4,
      parentName: newStudParent.trim(),
      parentPhone: newStudParentPhone.trim(),
      mentorId: newStudMentor || undefined,
    });

    setNewStudUsn('');
    setNewStudName('');
    setNewStudEmail('');
    setNewStudPhone('');
    setShowAddStudentModal(false);
  };

  const handleAssignSubmit = () => {
    if (!selectedMentorForAssignment || selectedStudentIds.length === 0) return;
    assignMentees(selectedMentorForAssignment, selectedStudentIds);
    setSelectedStudentIds([]);
  };

  const handleSelectAllUnassigned = () => {
    const unassigned = deptStudents.filter((s) => !s.mentorId).map((s) => s.id);
    setSelectedStudentIds(unassigned);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Title & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
              <Briefcase className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Department Administrator Portal
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Department of {dept?.name} ({dept?.code}) • Mentors, Students, Academic Records & Mentor–Mentee Assignment
          </p>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setActiveTab('DASHBOARD')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'DASHBOARD' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('MENTORS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'MENTORS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mentors ({deptMentors.length})
          </button>
          <button
            onClick={() => setActiveTab('STUDENTS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'STUDENTS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Students ({deptStudents.length})
          </button>
          <button
            onClick={() => setActiveTab('ASSIGNMENTS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'ASSIGNMENTS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mentor Assignments
          </button>
          <button
            onClick={() => setActiveTab('AUDIT_LOGS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'AUDIT_LOGS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dept Audit Logs
          </button>
        </div>
      </div>

      {/* 1. DASHBOARD TAB (Section 7) */}
      {activeTab === 'DASHBOARD' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Faculty Mentors</span>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{deptMentors.length}</p>
              <p className="text-[11px] text-slate-400 mt-1">Full-time department faculty</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Mentees</span>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{deptStudents.length}</p>
              <p className="text-[11px] text-emerald-600 font-medium mt-1">
                {deptStudents.filter((s) => s.mentorId).length} Assigned ({Math.round((deptStudents.filter((s) => s.mentorId).length / (deptStudents.length || 1)) * 100)}%)
              </p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">At-Risk Students</span>
              <p className="text-3xl font-extrabold text-rose-600 mt-1">
                {deptStudents.filter((s) => getStudentRiskAnalysis(s.id).riskLevel === 'RED').length}
              </p>
              <p className="text-[11px] text-rose-500 mt-1">Requires immediate mentoring</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Action Plans</span>
              <p className="text-3xl font-extrabold text-amber-600 mt-1">
                {actionPlans.filter((p) => p.status === 'In Progress' || p.status === 'Pending').length}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Continuous improvement</p>
            </div>
          </div>

          {/* Mentor Workload Summary */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-4">Mentor Mentorship Workload Distribution</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deptMentors.map((m) => {
                const assignedCount = deptStudents.filter((s) => s.mentorId === m.id).length;
                const percent = Math.round((assignedCount / m.maxMentees) * 100);

                return (
                  <div key={m.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{m.name}</h4>
                        <p className="text-xs text-slate-500">{m.designation}</p>
                      </div>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white border border-slate-200">
                        {assignedCount} / {m.maxMentees} Mentees
                      </span>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          percent > 90 ? 'bg-rose-500' : percent > 60 ? 'bg-amber-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      ></div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span>Login ID: <strong className="text-slate-700">{m.loginId}</strong></span>
                      <span>{m.email}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. MENTORS MANAGEMENT TAB (Section 8) */}
      {activeTab === 'MENTORS' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Faculty Mentors ({dept.code})</h2>
              <p className="text-xs text-slate-500">Add manually or upload bulk CSV/Excel with 7-step validation</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowMentorExcelModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" /> Bulk Excel/CSV
              </button>
              <button
                onClick={() => setShowAddMentorModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" /> Add Mentor Manually
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Mentor Name</th>
                    <th className="px-6 py-3">Login ID</th>
                    <th className="px-6 py-3">Designation</th>
                    <th className="px-6 py-3">Email & Phone</th>
                    <th className="px-6 py-3 text-center">Assigned Mentees</th>
                    <th className="px-6 py-3 text-center">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deptMentors.map((m) => {
                    const assigned = deptStudents.filter((s) => s.mentorId === m.id).length;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/80">
                        <td className="px-6 py-3.5 font-bold text-slate-900">{m.name}</td>
                        <td className="px-6 py-3.5 font-mono text-indigo-700 font-bold">{m.loginId}</td>
                        <td className="px-6 py-3.5 text-slate-700">{m.designation}</td>
                        <td className="px-6 py-3.5 text-slate-600">
                          <div>{m.email}</div>
                          <div className="text-[11px] text-slate-400">{m.phone}</div>
                        </td>
                        <td className="px-6 py-3.5 text-center font-bold text-slate-800">
                          {assigned} / {m.maxMentees}
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            m.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {m.active ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            onClick={() => toggleMentorStatus(m.id)}
                            className="text-xs font-semibold text-slate-600 hover:text-indigo-600 underline"
                          >
                            {m.active ? 'Deactivate' : 'Activate'}
                          </button>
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

      {/* 3. STUDENTS MANAGEMENT TAB (Section 9) */}
      {activeTab === 'STUDENTS' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Department Students (Mentees)</h2>
              <p className="text-xs text-slate-500">Manage student enrollment, credentials, risk status & digital portfolios</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowStudentExcelModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" /> Bulk Excel/CSV
              </button>
              <button
                onClick={() => setShowAddStudentModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" /> Add Student Manually
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by USN, student name, or email..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'GREEN', 'YELLOW', 'RED'].map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setStudentRiskFilter(tier)}
                  className={`text-xs px-2.5 py-1 rounded-lg font-semibold cursor-pointer border ${
                    studentRiskFilter === tier
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tier === 'ALL' ? 'All Risks' : tier === 'GREEN' ? '✓ Good' : tier === 'YELLOW' ? '⚡ Monitor' : '⚠ Critical'}
                </button>
              ))}
              <input
                type="text"
                placeholder="Filter batch..."
                value={studentBatchFilter === 'ALL' ? '' : studentBatchFilter}
                onChange={(e) => setStudentBatchFilter(e.target.value ? e.target.value : 'ALL')}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 focus:outline-none w-28"
              />
            </div>
          </div>

          {/* Students Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">USN</th>
                    <th className="px-6 py-3">Student Name</th>
                    <th className="px-6 py-3">Semester & Batch</th>
                    <th className="px-6 py-3">Assigned Mentor</th>
                    <th className="px-6 py-3 text-center">Att %</th>
                    <th className="px-6 py-3 text-center">IA Avg %</th>
                    <th className="px-6 py-3 text-center">Risk Tier</th>
                    <th className="px-6 py-3 text-right">Portfolio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s) => {
                    const mentor = deptMentors.find((m) => m.id === s.mentorId);
                    const risk = getStudentRiskAnalysis(s.id);

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/80">
                        <td className="px-6 py-3.5 font-mono font-bold text-slate-900">{s.usn}</td>
                        <td className="px-6 py-3.5">
                          <div className="font-bold text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500">{s.email}</div>
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">
                          Sem {s.semester} • Sec {s.sectionId.includes('b') ? 'B' : 'A'}
                        </td>
                        <td className="px-6 py-3.5 text-slate-700">
                          {mentor ? (
                            <span className="font-semibold text-slate-900">{mentor.name}</span>
                          ) : (
                            <span className="text-amber-600 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-center font-bold">
                          <span className={risk.attendancePercentage < 75 ? 'text-rose-600' : 'text-emerald-700'}>
                            {risk.attendancePercentage}%
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-center font-bold text-indigo-700">
                          {risk.iaAverage}%
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            risk.riskLevel === 'RED'
                              ? 'bg-rose-100 text-rose-800'
                              : risk.riskLevel === 'YELLOW'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {risk.riskLevel}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            onClick={() => setSelectedStudentForPortfolio(s)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 underline"
                          >
                            View Portfolio
                          </button>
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

      {/* 4. MENTOR-MENTEE ASSIGNMENT (Section 11) */}
      {activeTab === 'ASSIGNMENTS' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Mentor–Mentee Workload & Allocation Engine</h2>
              <p className="text-xs text-slate-500">
                Rule (Section 11): Only same-department mentors can receive students. Rebalance mentor workloads.
              </p>
            </div>

            {/* Target Mentor Selection & Action */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Assign to Mentor ID/Name:
                </label>
                <input
                  type="text"
                  value={selectedMentorForAssignment}
                  onChange={(e) => setSelectedMentorForAssignment(e.target.value)}
                  placeholder="Enter Mentor ID or Name..."
                  className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 w-52"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllUnassigned}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Select All Unassigned
                </button>
                <button
                  type="button"
                  onClick={handleAssignSubmit}
                  disabled={selectedStudentIds.length === 0}
                  className="px-4 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
                >
                  Assign {selectedStudentIds.length} Selected Student(s)
                </button>
              </div>
            </div>

            {/* Students Table with Checkboxes */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-center w-12">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.length === deptStudents.length && deptStudents.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedStudentIds(deptStudents.map((s) => s.id));
                          else setSelectedStudentIds([]);
                        }}
                      />
                    </th>
                    <th className="px-4 py-3">USN</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Batch & Section</th>
                    <th className="px-4 py-3">Current Mentor</th>
                    <th className="px-4 py-3 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deptStudents.map((s) => {
                    const currentM = deptMentors.find((m) => m.id === s.mentorId);
                    const isSelected = selectedStudentIds.includes(s.id);

                    return (
                      <tr key={s.id} className={`hover:bg-slate-50/80 ${isSelected ? 'bg-indigo-50/40' : ''}`}>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedStudentIds([...selectedStudentIds, s.id]);
                              else setSelectedStudentIds(selectedStudentIds.filter((id) => id !== s.id));
                            }}
                          />
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">{s.usn}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                        <td className="px-4 py-3 text-slate-600">Sem {s.semester} • Sec {s.sectionId.includes('b') ? 'B' : 'A'}</td>
                        <td className="px-4 py-3">
                          {currentM ? (
                            <span className="font-semibold text-slate-800">{currentM.name}</span>
                          ) : (
                            <span className="text-amber-600 italic font-medium">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {s.mentorId && (
                            <button
                              onClick={() => removeMentee(s.id)}
                              className="text-xs text-rose-600 hover:text-rose-800 underline font-medium"
                            >
                              Remove Assignment
                            </button>
                          )}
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

      {/* 5. AUDIT LOGS (Section 34) */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">Department Audit Logs ({dept.code})</h3>
            <p className="text-xs text-slate-500">
              Filtered audit records for mentor creations, mentee assignments, marks entries, and activity verifications
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Module</th>
                  <th className="px-6 py-3">Action</th>
                  <th className="px-6 py-3">Record Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {auditLogs
                  .filter((log) => !log.departmentId || log.departmentId === currentDeptId)
                  .map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3 text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                      <td className="px-6 py-3 font-sans font-semibold text-slate-900">{log.userName}</td>
                      <td className="px-6 py-3 font-sans text-indigo-700 font-semibold">{log.module}</td>
                      <td className="px-6 py-3 font-bold text-slate-800">{log.action}</td>
                      <td className="px-6 py-3 font-sans text-slate-600">{log.details}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Smart Excel Modals (Section 31 & 32) */}
      <SmartExcelModal
        isOpen={showMentorExcelModal}
        onClose={() => setShowMentorExcelModal(false)}
        title="Import Department Mentors (CSV / Excel)"
        moduleType="mentors"
        onImport={(rows) => {
          importMentors(rows);
        }}
      />

      <SmartExcelModal
        isOpen={showStudentExcelModal}
        onClose={() => setShowStudentExcelModal(false)}
        title="Import Students / Mentees (CSV / Excel)"
        moduleType="students"
        onImport={(rows) => {
          importStudents(rows);
        }}
      />

      {/* Add Mentor Manually Modal */}
      {showAddMentorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Add Mentor Manually</h3>
            <form onSubmit={handleCreateMentor} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mentor Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. K. V. Suresh"
                  value={newMentorName}
                  onChange={(e) => setNewMentorName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Login ID (Username)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. mentor_suresh"
                  value={newMentorLoginId}
                  onChange={(e) => setNewMentorLoginId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  placeholder="suresh@college.edu.in"
                  value={newMentorEmail}
                  onChange={(e) => setNewMentorEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <input
                    type="text"
                    value={newMentorDesig}
                    onChange={(e) => setNewMentorDesig(e.target.value)}
                    placeholder="e.g. Assistant Professor, Professor"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Mentee Capacity</label>
                  <input
                    type="number"
                    value={newMentorMax}
                    onChange={(e) => setNewMentorMax(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddMentorModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700"
                >
                  Save Mentor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Student Manually Modal */}
      {showAddStudentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Add Student Manually</h3>
            <form onSubmit={handleCreateStudent} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unique Student Number (USN)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3VC23IS125"
                  value={newStudUsn}
                  onChange={(e) => setNewStudUsn(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Varun Kulkarni"
                  value={newStudName}
                  onChange={(e) => setNewStudName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  placeholder="varun@college.edu.in"
                  value={newStudEmail}
                  onChange={(e) => setNewStudEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch</label>
                  <input
                    type="text"
                    value={newStudBatch}
                    onChange={(e) => setNewStudBatch(e.target.value)}
                    placeholder="e.g. 2024-2028"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={newStudSemester}
                    onChange={(e) => setNewStudSemester(Number(e.target.value) || 1)}
                    placeholder="1 - 8"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Initial Mentor ID/Name (Optional)</label>
                <input
                  type="text"
                  value={newStudMentor}
                  onChange={(e) => setNewStudMentor(e.target.value)}
                  placeholder="Enter mentor ID or Name..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700"
                >
                  Save Student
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
              mentor={deptMentors.find((m) => m.id === selectedStudentForPortfolio.mentorId)}
              department={dept}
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
    </div>
  );
};
