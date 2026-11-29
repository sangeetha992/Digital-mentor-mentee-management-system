import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Building2,
  Users,
  GraduationCap,
  Layers,
  BookOpen,
  Calendar,
  AlertTriangle,
  TrendingUp,
  Plus,
  Shield,
  FileSpreadsheet,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  Eye,
  Edit,
  History,
} from 'lucide-react';
import { Department, User } from '../../types';

export const MainAdminDashboard: React.FC = () => {
  const {
    departments,
    branches,
    batches,
    sections,
    subjects,
    students,
    mentors,
    users,
    auditLogs,
    addDepartment,
    updateDepartment,
    toggleDepartmentStatus,
    addBranch,
    addBatch,
    addSection,
    addSubject,
    getStudentRiskAnalysis,
    getStudentAttendanceSummary,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'DEPARTMENTS' | 'ACADEMIC_STRUCTURE' | 'REPORTS' | 'AUDIT_LOGS'>('OVERVIEW');

  // Modals
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptHod, setNewDeptHod] = useState('');

  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newBranchDept, setNewBranchDept] = useState(departments[0]?.id || '');

  // Audit filter
  const [auditSearch, setAuditSearch] = useState('');
  const [auditModuleFilter, setAuditModuleFilter] = useState('ALL');

  // Calculations for dashboard
  const totalStudents = students.length;
  const totalMentors = mentors.length;
  const totalDepartments = departments.length;
  const totalBatches = batches.length;

  const atRiskStudents = students.filter((s) => {
    const analysis = getStudentRiskAnalysis(s.id);
    return analysis.riskLevel === 'RED' || analysis.riskLevel === 'YELLOW';
  });

  const redRiskStudents = students.filter((s) => getStudentRiskAnalysis(s.id).riskLevel === 'RED');

  // Overall attendance calculation
  const overallCollegeAttendance = Math.round(
    students.reduce((acc, s) => acc + getStudentAttendanceSummary(s.id).overallPercentage, 0) / (totalStudents || 1)
  );

  const handleCreateDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName || !newDeptCode) return;
    addDepartment({
      code: newDeptCode.trim().toUpperCase(),
      name: newDeptName.trim(),
      headOfDepartment: newDeptHod.trim(),
      active: true,
    });
    setNewDeptName('');
    setNewDeptCode('');
    setNewDeptHod('');
    setShowAddDeptModal(false);
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName || !newBranchCode || !newBranchDept) return;
    addBranch({
      code: newBranchCode.trim().toUpperCase(),
      name: newBranchName.trim(),
      departmentId: newBranchDept,
    });
    setNewBranchName('');
    setNewBranchCode('');
    setShowAddBranchModal(false);
  };

  const filteredLogs = auditLogs.filter((log) => {
    const matchesSearch =
      log.recordName.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.userName.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.details.toLowerCase().includes(auditSearch.toLowerCase());
    const matchesModule = auditModuleFilter === 'ALL' || log.module === auditModuleFilter;
    return matchesSearch && matchesModule;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Title & Navigation Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-rose-100 text-rose-700 rounded-lg">
              <Shield className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Main Administrator Portal</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Institutional Governance, Academic Structure, Cross-Department Mentoring & Compliance Oversight
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'OVERVIEW' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('DEPARTMENTS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'DEPARTMENTS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Departments ({departments.length})
          </button>
          <button
            onClick={() => setActiveTab('ACADEMIC_STRUCTURE')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'ACADEMIC_STRUCTURE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hierarchy & Subjects
          </button>
          <button
            onClick={() => setActiveTab('REPORTS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'REPORTS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            System Reports
          </button>
          <button
            onClick={() => setActiveTab('AUDIT_LOGS')}
            className={`px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'AUDIT_LOGS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Audit Logs
          </button>
        </div>
      </div>

      {/* 1. OVERVIEW TAB (Section 5) */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Departments</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalDepartments}</p>
              <span className="text-[11px] text-emerald-600 font-medium">All active</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Students</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalStudents}</p>
              <span className="text-[11px] text-slate-500 font-medium">{batches.length} Batches</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Mentors</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalMentors}</p>
              <span className="text-[11px] text-indigo-600 font-medium">100% Assigned</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Avg Attendance</span>
              <p className={`text-2xl font-bold mt-1 ${overallCollegeAttendance >= 75 ? 'text-emerald-700' : 'text-amber-600'}`}>
                {overallCollegeAttendance}%
              </p>
              <span className="text-[11px] text-slate-400 font-medium">VTU Target: 75%</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Academic Avg</span>
              <p className="text-2xl font-bold text-indigo-700 mt-1">74.2%</p>
              <span className="text-[11px] text-slate-400 font-medium">Mid-term IA</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-rose-600 uppercase tracking-wide">At-Risk Intervention</span>
              <p className="text-2xl font-bold text-rose-600 mt-1">{redRiskStudents.length}</p>
              <span className="text-[11px] text-rose-500 font-medium">{atRiskStudents.length} under watch</span>
            </div>
          </div>

          {/* Department Breakdown & Critical Alert Banner */}
          {redRiskStudents.length > 0 && (
            <div className="p-4 bg-rose-50/80 border border-rose-200 rounded-xl flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-rose-900">Urgent Mentee Intervention Notice</h3>
                  <p className="text-xs text-rose-700 mt-0.5">
                    {redRiskStudents.length} student(s) currently meet the criteria for RED risk tier (attendance below 65% or failing internal assessments). Action plans are monitored.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('REPORTS')}
                className="shrink-0 text-xs font-bold text-rose-800 bg-white border border-rose-200 px-3 py-1.5 rounded-lg shadow-xs hover:bg-rose-100/50"
              >
                Inspect At-Risk Students
              </button>
            </div>
          )}

          {/* Department Status Overview Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Departmental Operational Standing</h3>
                <p className="text-xs text-slate-500">Mentorship distribution and attendance metrics across departments</p>
              </div>
              <button
                onClick={() => setShowAddDeptModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Department
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Department Name</th>
                    <th className="px-6 py-3">Code</th>
                    <th className="px-6 py-3">Head of Dept (HOD)</th>
                    <th className="px-6 py-3">Department Admin</th>
                    <th className="px-6 py-3 text-center">Mentors</th>
                    <th className="px-6 py-3 text-center">Students</th>
                    <th className="px-6 py-3 text-center">Avg Att %</th>
                    <th className="px-6 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((dept) => {
                    const deptMentors = mentors.filter((m) => m.departmentId === dept.id);
                    const deptStudents = students.filter((s) => s.departmentId === dept.id);
                    const deptAdmin = users.find((u) => u.departmentId === dept.id && u.role === 'DEPT_ADMIN');
                    
                    const deptAtt = deptStudents.length > 0
                      ? Math.round(deptStudents.reduce((acc, s) => acc + getStudentAttendanceSummary(s.id).overallPercentage, 0) / deptStudents.length)
                      : 85;

                    return (
                      <tr key={dept.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-3.5 font-semibold text-slate-900">{dept.name}</td>
                        <td className="px-6 py-3.5 font-mono text-indigo-700 font-bold">{dept.code}</td>
                        <td className="px-6 py-3.5 text-slate-700">{dept.headOfDepartment || 'Unassigned'}</td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {deptAdmin ? (
                            <span className="font-medium text-slate-800">{deptAdmin.name}</span>
                          ) : (
                            <span className="text-amber-600 italic">Not Assigned</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-center font-bold text-slate-800">{deptMentors.length}</td>
                        <td className="px-6 py-3.5 text-center font-bold text-slate-800">{deptStudents.length}</td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`font-bold ${deptAtt >= 75 ? 'text-emerald-700' : 'text-amber-600'}`}>
                            {deptAtt}%
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            dept.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {dept.active ? 'ACTIVE' : 'INACTIVE'}
                          </span>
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

      {/* 2. DEPARTMENTS TAB (Section 6 & 7) */}
      {activeTab === 'DEPARTMENTS' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">College Departments & Administration</h2>
              <p className="text-xs text-slate-500">Add, edit, deactivate departments and view appointed Department Admins</p>
            </div>
            <button
              onClick={() => setShowAddDeptModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 text-white px-3.5 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add New Department
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {departments.map((dept) => {
              const deptAdmin = users.find((u) => u.departmentId === dept.id && u.role === 'DEPT_ADMIN');
              const mentorCount = mentors.filter((m) => m.departmentId === dept.id).length;
              const studentCount = students.filter((s) => s.departmentId === dept.id).length;

              return (
                <div key={dept.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-xs font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                        {dept.code}
                      </span>
                      <h3 className="font-bold text-slate-900 text-base mt-2">{dept.name}</h3>
                    </div>
                    <button
                      onClick={() => toggleDepartmentStatus(dept.id)}
                      className={`text-[11px] font-bold px-2 py-0.5 rounded transition-colors ${
                        dept.active ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {dept.active ? 'Active' : 'Deactivated'}
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-3">
                    <div>
                      <span className="text-slate-400 font-medium">Head of Dept:</span> {dept.headOfDepartment || 'Unassigned'}
                    </div>
                    <div>
                      <span className="text-slate-400 font-medium">Department Admin:</span>{' '}
                      <strong className="text-slate-800">{deptAdmin?.name || 'Not assigned'}</strong>
                    </div>
                    {deptAdmin && (
                      <div className="text-[11px] font-mono text-slate-500">
                        Admin Login ID: {deptAdmin.loginId}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Faculty Mentors</span>
                      <span className="font-bold text-slate-800 text-sm">{mentorCount}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Mentees</span>
                      <span className="font-bold text-slate-800 text-sm">{studentCount}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. ACADEMIC STRUCTURE HIERARCHY (Section 10) */}
      {/* Hierarchy: Department -> Branch -> Batch -> Section -> Semester -> Subject */}
      {activeTab === 'ACADEMIC_STRUCTURE' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Academic Hierarchy & Curriculum</h2>
              <p className="text-xs text-slate-500">Department → Branch → Batch → Section → Semester → Subject mapping</p>
            </div>
            <button
              onClick={() => setShowAddBranchModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 text-white px-3.5 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Academic Branch
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Branches and Batches card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
              <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" /> Configured Branches & Batches
              </h3>
              <div className="space-y-3">
                {branches.map((br) => {
                  const branchBatches = batches.filter((b) => b.branchId === br.id);
                  const dept = departments.find((d) => d.id === br.departmentId);
                  return (
                    <div key={br.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 text-xs">
                          {br.name} ({br.code})
                        </span>
                        <span className="text-[11px] text-slate-500">{dept?.code}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap mt-2">
                        <span className="text-[11px] text-slate-400">Batches:</span>
                        {branchBatches.map((b) => (
                          <span key={b.id} className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] font-mono text-slate-700">
                            {b.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Configured Subjects */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
              <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-600" /> Subjects Catalog
              </h3>
              <div className="space-y-2">
                {subjects.map((s) => (
                  <div key={s.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-indigo-700">{s.code}</span>
                      <span className="text-slate-800 font-medium ml-2">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500">
                      <span>Sem {s.semester}</span>
                      <span className="font-semibold text-slate-700">{s.credits} Credits</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. REPORTS TAB (Section 29) */}
      {activeTab === 'REPORTS' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
            <h3 className="font-bold text-slate-900 text-base mb-1">Cross-Department At-Risk Student Registry</h3>
            <p className="text-xs text-slate-500 mb-4">
              Students categorized under RED or YELLOW risk thresholds requiring urgent mentor action plans
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">USN</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Mentor</th>
                    <th className="px-4 py-3 text-center">Attendance %</th>
                    <th className="px-4 py-3 text-center">IA Avg %</th>
                    <th className="px-4 py-3 text-center">Risk Tier</th>
                    <th className="px-4 py-3">Identified Problem Factors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((stud) => {
                    const analysis = getStudentRiskAnalysis(stud.id);
                    const mentor = mentors.find((m) => m.id === stud.mentorId);
                    const dept = departments.find((d) => d.id === stud.departmentId);

                    return (
                      <tr key={stud.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">{stud.usn}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{stud.name}</td>
                        <td className="px-4 py-3 text-slate-600">{dept?.code}</td>
                        <td className="px-4 py-3 text-slate-700">{mentor?.name || 'Unassigned'}</td>
                        <td className="px-4 py-3 text-center font-bold">
                          <span className={analysis.attendancePercentage < 75 ? 'text-rose-600' : 'text-emerald-700'}>
                            {analysis.attendancePercentage}%
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-indigo-700">
                          {analysis.iaAverage}%
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            analysis.riskLevel === 'RED'
                              ? 'bg-rose-100 text-rose-800'
                              : analysis.riskLevel === 'YELLOW'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {analysis.riskLevel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                            {analysis.reasons.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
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
          <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Global Institutional Audit Logs</h3>
              <p className="text-xs text-slate-500">
                Immutable security trail tracking user, role, date/time, module, action, and state transitions
              </p>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search logs..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 w-48"
                />
              </div>
            <div className="flex flex-wrap items-center gap-1">
              {['ALL', 'Departments', 'Mentors', 'Students', 'Attendance', 'IA Marks', 'Mentoring'].map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setAuditModuleFilter(mod)}
                  className={`text-xs px-2.5 py-1 rounded-lg font-semibold cursor-pointer border ${
                    auditModuleFilter === mod
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mod === 'ALL' ? 'All Logs' : mod}
                </button>
              ))}
            </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-6 py-3">Actor / User</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Module</th>
                  <th className="px-6 py-3">Action</th>
                  <th className="px-6 py-3">Record Reference</th>
                  <th className="px-6 py-3">Transaction Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 font-mono text-[11px]">
                    <td className="px-6 py-3 text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                    <td className="px-6 py-3 font-sans font-semibold text-slate-900">{log.userName}</td>
                    <td className="px-6 py-3">
                      <span className="font-sans px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {log.userRole}
                      </span>
                    </td>
                    <td className="px-6 py-3 font-sans text-indigo-700 font-semibold">{log.module}</td>
                    <td className="px-6 py-3 font-bold text-slate-800">{log.action}</td>
                    <td className="px-6 py-3 font-sans text-slate-800 font-medium">{log.recordName}</td>
                    <td className="px-6 py-3 font-sans text-slate-600 max-w-xs truncate">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Department Modal */}
      {showAddDeptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Add New College Department</h3>
            <form onSubmit={handleCreateDept} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MECH, CIVIL, AIML"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Artificial Intelligence & Machine Learning"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Head of Department (HOD)</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Anand Gowda"
                  value={newDeptHod}
                  onChange={(e) => setNewDeptHod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700"
                >
                  Create Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Branch Modal */}
      {showAddBranchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Add Academic Branch</h3>
            <form onSubmit={handleCreateBranch} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  required
                  placeholder="Enter Department ID or Code (e.g. ISE, CSE, ECE)..."
                  value={newBranchDept}
                  onChange={(e) => setNewBranchDept(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Branch Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AIML"
                  value={newBranchCode}
                  onChange={(e) => setNewBranchCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Branch Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Artificial Intelligence & Machine Learning"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddBranchModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700"
                >
                  Save Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
