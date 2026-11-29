import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SPECIFIED_LOGIN_DEPARTMENTS } from '../types';
import {
  GraduationCap,
  ShieldCheck,
  Lock,
  User,
  KeyRound,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  UserPlus,
  Building2,
  Sparkles,
  Calendar,
  Award,
  Clock,
  TrendingUp,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const {
    loginMentor,
    loginStudent,
    registerMentor,
    mentors,
  } = useApp();

  // Mode: Sign In or Faculty Registration
  const [authMode, setAuthMode] = useState<'SIGN_IN' | 'REGISTER'>('SIGN_IN');

  // Sign In Role Tab: MENTOR | STUDENT
  const [loginRole, setLoginRole] = useState<'MENTOR' | 'STUDENT'>('MENTOR');

  // Login state: Dropdown department selection (defaults to ise)
  const [loginDepartment, setLoginDepartment] = useState('ise');
  const [loginIdInput, setLoginIdInput] = useState('');
  const [loginPasswordInput, setLoginPasswordInput] = useState('');

  // Register Mentor Form state
  const [mentorName, setMentorName] = useState('');
  const [mentorLoginId, setMentorLoginId] = useState('');
  const [mentorEmail, setMentorEmail] = useState('');
  const [mentorPhone, setMentorPhone] = useState('');
  const [mentorDept, setMentorDept] = useState('ise');
  const [mentorDesig, setMentorDesig] = useState('Assistant Professor');
  const [mentorPassword, setMentorPassword] = useState('');
  const [mentorConfirmPassword, setMentorConfirmPassword] = useState('');
  const [mentorPasskey, setMentorPasskey] = useState('');

  // Feedback messages
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active registered mentors list
  const activeMentors = mentors.filter((m) => m.active);

  // Handle Sign In
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!loginIdInput.trim() || !loginPasswordInput.trim()) {
      setErrorMsg('Please enter both your Login ID / USN and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (loginRole === 'MENTOR') {
        const res = await loginMentor(loginIdInput.trim(), loginPasswordInput);
        if (!res.success) {
          setErrorMsg(res.message);
        } else {
          setSuccessMsg(res.message);
        }
      } else {
        const res = await loginStudent(loginIdInput.trim().toUpperCase(), loginPasswordInput);
        if (!res.success) {
          setErrorMsg(res.message);
        } else {
          setSuccessMsg(res.message);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Mentor Registration
  const handleRegisterMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!mentorPasskey.trim()) {
      setErrorMsg('Institutional Faculty Passkey is required to register as a mentor.');
      return;
    }
    if (mentorPassword !== mentorConfirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }
    if (mentorPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedDeptObj = SPECIFIED_LOGIN_DEPARTMENTS.find((d) => d.code === mentorDept.toLowerCase());
      const resolvedDept = selectedDeptObj ? selectedDeptObj.name : mentorDept;

      const res = await registerMentor({
        name: mentorName.trim(),
        loginId: mentorLoginId.trim(),
        password: mentorPassword,
        email: mentorEmail.trim(),
        phone: mentorPhone.trim(),
        departmentId: resolvedDept,
        designation: mentorDesig.trim() || 'Assistant Professor',
        passkey: mentorPasskey.trim(),
      });

      if (!res.success) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.message);
        setLoginRole('MENTOR');
        setLoginIdInput(mentorLoginId.trim());
        setLoginDepartment(mentorDept);
        setAuthMode('SIGN_IN');
        setMentorName('');
        setMentorLoginId('');
        setMentorEmail('');
        setMentorPhone('');
        setMentorPassword('');
        setMentorConfirmPassword('');
        setMentorPasskey('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/90 via-indigo-50/60 to-sky-50/80 text-slate-800 flex flex-col font-sans selection:bg-blue-600 selection:text-white relative overflow-hidden">
      {/* Decorative ambient color spots */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-96 h-96 bg-indigo-300/20 rounded-full blur-3xl pointer-events-none" />

      {/* Top Institutional Header Bar */}
      <header className="border-b border-indigo-100/90 bg-white/90 backdrop-blur-md sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-500 p-0.5 shadow-md shadow-blue-500/20 flex items-center justify-center">
              <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-indigo-600" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg sm:text-xl text-slate-900 tracking-tight">
                  Digital Mentor–Mentee System
                </span>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  v4.0 Professional
                </span>
              </div>
              <p className="text-xs text-indigo-700 font-semibold">
                Academic Mentoring & Student e-Portfolio Portal · VTU Affiliated
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-6">
            <div className="hidden lg:flex items-center gap-5 text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Academic Session 2026–2027
              </span>
              <span className="text-slate-300">|</span>
              <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                10:1 Ratio Mandate Active
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setAuthMode('SIGN_IN');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                authMode === 'SIGN_IN'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                  : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200 shadow-xs'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('REGISTER');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                authMode === 'REGISTER'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                  : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200 shadow-xs'
              }`}
            >
              Register Account
            </button>
          </div>
        </div>
      </header>

      {/* Main Website Showcase & Authentication Grid */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start relative z-10">
        
        {/* Left Column: Institutional Website Hero & Interactive Explorer */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* Eyebrow & Headline */}
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100/80 border border-blue-200 text-blue-900 text-xs font-bold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Official Institutional Mentoring Portal</span>
            </div>
            
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
              Guiding Scholars to <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600">Excellence</span> Through Dedicated Faculty Mentoring
            </h1>
            
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-normal max-w-2xl">
              A comprehensive digital academic portal connecting faculty mentors with student scholars. Track daily hourly attendance, record continuous internal assessment (CIE) scores, maintain confidential counseling logs, and verify digital student e-portfolios under the strict VTU 10-student mentor capacity standard.
            </p>
          </div>

          {/* 4 Interactive Feature Exploration Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            
            <div className="p-5 rounded-2xl bg-white/95 border border-blue-100 hover:border-blue-300 shadow-sm hover:shadow-md transition-all group">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center justify-between">
                <span>10:1 Ratio Guarantee</span>
                <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded font-mono font-bold">VTU Standard</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Strict limit of maximum 10 students per faculty mentor for personalized counseling and focused academic guidance.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white/95 border border-emerald-100 hover:border-emerald-300 shadow-sm hover:shadow-md transition-all group">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center justify-between">
                <span>Daily Attendance Studio</span>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-mono font-bold">75% Alert</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Hourly attendance tracking with instant calculation, risk classification, and automated parent communication links.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white/95 border border-purple-100 hover:border-purple-300 shadow-sm hover:shadow-md transition-all group">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center justify-between">
                <span>CIE & IA Marks Engine</span>
                <span className="text-[10px] text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded font-mono font-bold">IA1, IA2, IA3</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Continuous internal assessment logging, semester grade progression, and early detection of academic intervention needs.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white/95 border border-amber-100 hover:border-amber-300 shadow-sm hover:shadow-md transition-all group">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center justify-between">
                <span>Verified e-Portfolios</span>
                <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-mono font-bold">Print Ready</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Comprehensive 360° digital student records with hackathon proofs, paper publications, certifications, and mentor verifications.
              </p>
            </div>

          </div>

          {/* Academic Governance Metrics Banner */}
          <div className="p-5 rounded-2xl bg-white/90 border border-indigo-100 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs text-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-bold text-slate-900">
                Role-Based Governance: Faculty Mentor & Student Scholar Access Only
              </span>
            </div>
            <div className="text-slate-500 flex items-center gap-4 font-medium">
              <span>• Clean Database Ready</span>
              <span>• Designated Engineering Departments</span>
              <span>• Instant Persistent Storage</span>
            </div>
          </div>

        </div>

        {/* Right Column: Elegant Authentication Card */}
        <div className="lg:col-span-5 w-full">
          <div className="bg-white rounded-3xl shadow-xl shadow-indigo-900/10 border border-indigo-100 overflow-hidden text-slate-900 transition-all">
            
            {/* Top Auth Mode Tabs */}
            <div className="grid grid-cols-2 bg-slate-100/80 p-1.5 border-b border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('SIGN_IN');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`py-3 text-center text-xs font-bold tracking-wider uppercase rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  authMode === 'SIGN_IN'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Sign In to Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('REGISTER');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`py-3 text-center text-xs font-bold tracking-wider uppercase rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  authMode === 'REGISTER'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Faculty Registration
              </button>
            </div>

            <div className="p-6 sm:p-8">
              
              {/* Feedback Notifications */}
              {errorMsg && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-fade-in font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 animate-fade-in font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* ========================================================= */}
              {/* 1. SIGN IN MODE */}
              {/* ========================================================= */}
              {authMode === 'SIGN_IN' ? (
                <div className="space-y-5">
                  {/* Role Selector Pill */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Select Account Role
                    </label>
                    <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setLoginRole('MENTOR');
                          setErrorMsg('');
                          setLoginIdInput('');
                          setLoginPasswordInput('');
                        }}
                        className={`py-2.5 text-center rounded-lg transition-all cursor-pointer ${
                          loginRole === 'MENTOR'
                            ? 'bg-white text-indigo-700 shadow-sm font-bold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Faculty / Mentor
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginRole('STUDENT');
                          setErrorMsg('');
                          setLoginIdInput('');
                          setLoginPasswordInput('');
                        }}
                        className={`py-2.5 text-center rounded-lg transition-all cursor-pointer ${
                          loginRole === 'STUDENT'
                            ? 'bg-white text-indigo-700 shadow-sm font-bold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Student Scholar
                      </button>
                    </div>
                  </div>

                  {/* Student Notice Banner */}
                  {loginRole === 'STUDENT' && (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">Mentor-Provisioned Credentials</span>
                        <p className="text-blue-800 text-[11px] mt-0.5">
                          Student accounts cannot self-register. Please log in using your University Student Number (USN) and confidential password provided by your assigned Faculty Mentor.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Sign In Form */}
                  <form onSubmit={handleSignInSubmit} className="space-y-4">
                    {/* Department Dropdown Menu (Specified departments only) */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Department
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        <select
                          value={loginDepartment}
                          onChange={(e) => setLoginDepartment(e.target.value)}
                          className="w-full pl-9 pr-8 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-slate-900 font-semibold transition-colors cursor-pointer appearance-none"
                        >
                          {SPECIFIED_LOGIN_DEPARTMENTS.map((dept) => (
                            <option key={dept.code} value={dept.code}>
                              {dept.name}
                            </option>
                          ))}
                        </select>
                        <div className="absolute right-3 top-3.5 pointer-events-none text-slate-400 text-xs">
                          ▼
                        </div>
                      </div>
                    </div>

                    {/* Login ID / USN Input */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        {loginRole === 'STUDENT' ? 'University Student Number (USN)' : 'Faculty Login ID / Username'}
                      </label>
                      <div className="relative">
                        {loginRole === 'STUDENT' ? (
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        ) : (
                          <User className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        )}
                        <input
                          type="text"
                          required
                          value={loginIdInput}
                          onChange={(e) => setLoginIdInput(e.target.value)}
                          placeholder={
                            loginRole === 'STUDENT'
                              ? 'e.g. 1MS23IS001 or 3VC23IS120'
                              : 'e.g. mentor_dilip or dr_rajesh'
                          }
                          className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-slate-900 font-medium transition-colors"
                        />
                      </div>
                    </div>

                    {/* Password Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Password
                        </label>
                        <span className="text-[11px] text-slate-400">Encrypted</span>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        <input
                          type="password"
                          required
                          value={loginPasswordInput}
                          onChange={(e) => setLoginPasswordInput(e.target.value)}
                          placeholder="Enter your confidential password"
                          className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-slate-900 font-medium transition-colors"
                        />
                      </div>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full mt-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        'Authenticating...'
                      ) : (
                        <>
                          <span>Sign In as {loginRole === 'MENTOR' ? 'Faculty Mentor' : 'Student Scholar'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Clean System Guidance */}
                  <div className="pt-4 border-t border-slate-200 text-center space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Authorized Access Only
                    </p>
                    <p className="text-xs text-slate-600">
                      Faculty mentors can register using their institutional passkey and manage assigned student credentials via Excel/CSV imports in their dashboard.
                    </p>
                  </div>
                </div>
              ) : (
                /* ========================================================= */
                /* 2. REGISTRATION MODE (FACULTY ONLY WITH PASSKEY) */
                /* ========================================================= */
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-start gap-2.5">
                    <KeyRound className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Authorized Faculty Registration</span>
                      <p className="text-indigo-800 text-[11px] mt-0.5">
                        Mentor registration requires an institutional passkey. Student accounts are provisioned exclusively by faculty mentors.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleRegisterMentor} className="space-y-3.5 text-xs">
                    {/* Passkey Input */}
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                        Institutional Faculty Passkey *
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        <input
                          type="password"
                          required
                          autoComplete="off"
                          placeholder="Enter confidential faculty passkey"
                          value={mentorPasskey}
                          onChange={(e) => setMentorPasskey(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-mono font-medium"
                        />
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Enter the pre-authorized key provided by your institutional department coordinator.
                      </p>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                        Full Name with Designation *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dr. Rajesh Kumar, Professor"
                        value={mentorName}
                        onChange={(e) => setMentorName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-medium"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {/* Department Dropdown Menu */}
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Department *
                        </label>
                        <select
                          value={mentorDept}
                          onChange={(e) => setMentorDept(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-semibold text-slate-900 cursor-pointer"
                        >
                          {SPECIFIED_LOGIN_DEPARTMENTS.map((dept) => (
                            <option key={dept.code} value={dept.code}>
                              {dept.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Designation *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Assistant Professor"
                          value={mentorDesig}
                          onChange={(e) => setMentorDesig(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-medium"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Official Email *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="faculty@college.edu.in"
                          value={mentorEmail}
                          onChange={(e) => setMentorEmail(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Contact Phone
                        </label>
                        <input
                          type="tel"
                          placeholder="+91 98450 11223"
                          value={mentorPhone}
                          onChange={(e) => setMentorPhone(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                        Choose Faculty Login ID *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. mentor_rajesh"
                        value={mentorLoginId}
                        onChange={(e) => setMentorLoginId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-mono text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Password (min 6) *
                        </label>
                        <input
                          type="password"
                          required
                          placeholder="••••••••"
                          value={mentorPassword}
                          onChange={(e) => setMentorPassword(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Confirm Password *
                        </label>
                        <input
                          type="password"
                          required
                          placeholder="••••••••"
                          value={mentorConfirmPassword}
                          onChange={(e) => setMentorConfirmPassword(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full mt-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-xs uppercase tracking-wider"
                    >
                      <span>Register Faculty Mentor Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>

                  <div className="pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
                    <span>Already have a faculty account? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('SIGN_IN');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer ml-1"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>

      </main>

      {/* Collegiate Website Footer */}
      <footer className="border-t border-indigo-100 bg-white/90 py-8 text-xs text-slate-600 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-4 h-4 text-indigo-600" />
            <span className="font-semibold text-slate-800">
              Digital Mentor–Mentee Academic System · Official Institutional Portal
            </span>
          </div>
          <div className="flex items-center gap-6 text-slate-500">
            <span>VTU Academic Mandate Compliant</span>
            <span>·</span>
            <span>10:1 Student–Faculty Ratio</span>
            <span>·</span>
            <span>Role-Based Access Control</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
