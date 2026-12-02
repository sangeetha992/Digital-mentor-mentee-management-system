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
  FlaskConical,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const {
    loginMentor,
    loginStudent,
    loginDemo,
    registerMentor,
  } = useApp();

  // Mode: Sign In or Faculty Registration
  const [authMode, setAuthMode] = useState<'SIGN_IN' | 'REGISTER'>('SIGN_IN');

  // Sign In Role Tab: MENTOR | STUDENT (strictly 2 roles)
  const [loginRole, setLoginRole] = useState<'MENTOR' | 'STUDENT'>('MENTOR');

  // Sign In state
  const [loginIdInput, setLoginIdInput] = useState('');
  const [loginPasswordInput, setLoginPasswordInput] = useState('');
  const [loginInstitutionInput, setLoginInstitutionInput] = useState('');
  const [requiresInstitutionPrompt, setRequiresInstitutionPrompt] = useState(false);

  // Faculty Registration Form state
  const [mentorName, setMentorName] = useState('');
  const [mentorDeptSelect, setMentorDeptSelect] = useState('Information Science & Engineering (ISE)');
  const [customDepartment, setCustomDepartment] = useState('');
  const [mentorDesig, setMentorDesig] = useState('Assistant Professor');
  const [mentorEmail, setMentorEmail] = useState('');
  const [mentorPhone, setMentorPhone] = useState('');
  const [mentorLoginId, setMentorLoginId] = useState('');
  const [mentorPassword, setMentorPassword] = useState('');
  const [mentorConfirmPassword, setMentorConfirmPassword] = useState('');

  // Feedback messages
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!loginIdInput.trim() || !loginPasswordInput) {
      setErrorMsg('Please enter your Login ID / Email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanInstitution = loginInstitutionInput.trim() || undefined;
      const res =
        loginRole === 'MENTOR'
          ? await loginMentor(loginIdInput.trim(), loginPasswordInput, cleanInstitution)
          : await loginStudent(loginIdInput.trim(), loginPasswordInput, cleanInstitution);

      if (!res.success) {
        if (res.requiresInstitution) {
          setRequiresInstitutionPrompt(true);
        }
        setErrorMsg(res.message);
      } else {
        setRequiresInstitutionPrompt(false);
        setSuccessMsg(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoAccess = async (role: 'FACULTY_MENTOR' | 'STUDENT') => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsSubmitting(true);
    try {
      const res = await loginDemo(role);
      if (!res.success) {
        setErrorMsg(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const resolvedDepartment =
      mentorDeptSelect === 'OTHER' ? customDepartment.trim() : mentorDeptSelect;

    if (!mentorName.trim()) {
      setErrorMsg('Please enter your Full Name with Designation.');
      return;
    }
    if (!resolvedDepartment) {
      setErrorMsg('Please select or specify your Department.');
      return;
    }
    if (!mentorDesig.trim()) {
      setErrorMsg('Please enter your Designation.');
      return;
    }
    if (!mentorEmail.trim()) {
      setErrorMsg('Please enter your Official Email address.');
      return;
    }
    if (!mentorLoginId.trim()) {
      setErrorMsg('Please choose a Faculty Login ID.');
      return;
    }
    if (mentorPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (mentorPassword !== mentorConfirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    setIsSubmitting(true);
    try {
      const createdLoginId = mentorLoginId.trim();
      const res = await registerMentor({
        name: mentorName.trim(),
        department: resolvedDepartment,
        designation: mentorDesig.trim(),
        email: mentorEmail.trim().toLowerCase(),
        phone: mentorPhone.trim() || undefined,
        loginId: createdLoginId,
        password: mentorPassword,
      });

      if (!res.success) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.message);
        setAuthMode('SIGN_IN');
        setLoginRole('MENTOR');
        setLoginIdInput(createdLoginId);
        setLoginPasswordInput('');
        setMentorName('');
        setMentorEmail('');
        setMentorPhone('');
        setMentorLoginId('');
        setMentorPassword('');
        setMentorConfirmPassword('');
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
                  Multi-College Portal
                </span>
              </div>
              <p className="text-xs text-indigo-700 font-semibold">
                Academic Mentoring &amp; Student e-Portfolio Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden lg:flex items-center gap-5 text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Academic Session 2026–2027
              </span>
              <span className="text-slate-300">|</span>
              <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                Tenant-Isolated Institutions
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
              Register Faculty
            </button>
          </div>
        </div>
      </header>

      {/* Main Website Showcase & Authentication Grid */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start relative z-10">
        {/* Left Column: Institutional Website Hero & Interactive Explorer */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100/80 border border-blue-200 text-blue-900 text-xs font-bold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Multi-Institution Academic Mentoring Platform</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
              Guiding Scholars to{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600">
                Excellence
              </span>{' '}
              Across Colleges &amp; Campuses
            </h1>

            <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-normal max-w-2xl">
              A multi-college digital mentoring platform connecting Faculty Mentors with their assigned Student Mentees in a dedicated academic workspace covering daily attendance, CIE &amp; semester scoring, counseling logs, and verified digital student e-portfolios.
            </p>
          </div>

          {/* 4 Interactive Feature Exploration Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-5 rounded-2xl bg-white/95 border border-blue-100 hover:border-blue-300 shadow-sm hover:shadow-md transition-all group">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center justify-between">
                <span>Faculty Mentorship Workspace</span>
                <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded font-mono font-bold">
                  Mentor Scoped
                </span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Faculty mentors register directly to manage assigned student cohorts, academic progress, and counseling logs inside isolated records.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white/95 border border-emerald-100 hover:border-emerald-300 shadow-sm hover:shadow-md transition-all group">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center justify-between">
                <span>Daily Attendance Studio</span>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-mono font-bold">
                  75% Alert
                </span>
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
                <span>CIE &amp; Semester Results</span>
                <span className="text-[10px] text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded font-mono font-bold">
                  IA &amp; SEE
                </span>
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
                <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-mono font-bold">
                  Print Ready
                </span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Comprehensive 360° digital student records with hackathon proofs, paper publications, certifications, and mentor verifications.
              </p>
            </div>
          </div>

          {/* Isolated DEMO Mode Evaluation Banner (2 Roles Only) */}
          <div className="p-5 rounded-2xl bg-white/95 border border-indigo-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
                  <FlaskConical className="w-4 h-4" />
                </span>
                <div>
                  <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider block">
                    Interactive DEMO Sandbox
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Preview Faculty Mentor and Student Mentee portals using isolated sample data.
                  </span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                DEMO ONLY
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleDemoAccess('FACULTY_MENTOR')}
                className="px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-slate-800 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4 text-indigo-600" />
                <span>Demo Faculty / Mentor</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleDemoAccess('STUDENT')}
                className="px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <GraduationCap className="w-4 h-4 text-emerald-600" />
                <span>Demo Student / Mentee</span>
              </button>
            </div>
          </div>

          {/* Academic Governance Metrics Banner */}
          <div className="p-5 rounded-2xl bg-white/90 border border-indigo-100 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs text-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-bold text-slate-900">
                Two-Role Architecture: Faculty Mentor &amp; Student Mentee Access
              </span>
            </div>
            <div className="text-slate-500 flex items-center gap-4 font-medium flex-wrap">
              <span>• Encrypted Faculty Accounts</span>
              <span>• Mentor-Created Student Accounts</span>
              <span>• Read-Only Student Portal</span>
            </div>
          </div>
        </div>

        {/* Right Column: Authentication Card */}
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
                Sign In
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

              {/* 1. SIGN IN MODE */}
              {authMode === 'SIGN_IN' ? (
                <div className="space-y-5">
                  {/* Role Selector Pill (ONLY TWO ROLES) */}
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
                          setLoginInstitutionInput('');
                          setRequiresInstitutionPrompt(false);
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
                          setLoginInstitutionInput('');
                          setRequiresInstitutionPrompt(false);
                        }}
                        className={`py-2.5 text-center rounded-lg transition-all cursor-pointer ${
                          loginRole === 'STUDENT'
                            ? 'bg-white text-indigo-700 shadow-sm font-bold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Student / Mentee
                      </button>
                    </div>
                  </div>

                  {/* Role-specific informational banner */}
                  {loginRole === 'STUDENT' && (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">Faculty-Provisioned Read-Only Portal</span>
                        <p className="text-blue-800 text-[11px] mt-0.5 leading-relaxed">
                          Public student registration is disabled. Sign in using the USN or email and login password created for you by your faculty mentor. Academic records are strictly read-only.
                        </p>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSignInSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        {loginRole === 'STUDENT'
                          ? 'USN / Roll Number or Student Email'
                          : 'Faculty Login ID or Email'}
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
                              ? 'e.g. 3VC23IS001 or student@email.com'
                              : 'e.g. prof_anita or faculty@college.edu'
                          }
                          className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-slate-900 font-medium transition-colors"
                        />
                      </div>
                    </div>

                    {(requiresInstitutionPrompt || loginInstitutionInput.length > 0) && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                          College / Institution Name {requiresInstitutionPrompt ? '*' : '(Optional)'}
                        </label>
                        <div className="relative">
                          <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                          <input
                            type="text"
                            required={requiresInstitutionPrompt}
                            value={loginInstitutionInput}
                            onChange={(e) => setLoginInstitutionInput(e.target.value)}
                            placeholder="e.g. RYMEC or ABC Engineering College"
                            className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-slate-900 font-medium"
                          />
                        </div>
                        <p className="text-[11px] text-indigo-700 mt-1">
                          Multiple institutions share this USN. Enter your college name or sign in with your email address.
                        </p>
                      </div>
                    )}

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

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full mt-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        'Authenticating...'
                      ) : (
                        <>
                          <span>
                            Sign In as{' '}
                            {loginRole === 'MENTOR' ? 'Faculty Mentor' : 'Student Scholar'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="pt-4 border-t border-slate-200 text-center space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      New Faculty Member?
                    </p>
                    <p className="text-xs text-slate-600">
                      Create your Faculty Mentor account to get started.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('REGISTER');
                          setErrorMsg('');
                          setSuccessMsg('');
                        }}
                        className="font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                      >
                        Register Faculty
                      </button>
                    </p>
                  </div>
                </div>
              ) : (
                /* 2. FACULTY REGISTRATION */
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-start gap-2.5">
                    <UserPlus className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Faculty Mentor Registration</span>
                      <p className="text-indigo-800 text-[11px] mt-0.5 leading-relaxed">
                        Create your Faculty Mentor account to manage assigned student mentees, attendance, marks, counseling logs, and e-portfolios.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleRegisterMentor} className="space-y-3.5 text-xs">

                    {/* 2. Full Name with Designation */}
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

                    {/* 3. Department & 4. Designation */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Department *
                        </label>
                        <select
                          value={mentorDeptSelect}
                          onChange={(e) => setMentorDeptSelect(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-semibold text-slate-900 cursor-pointer"
                        >
                          {SPECIFIED_LOGIN_DEPARTMENTS.map((dept) => (
                            <option key={dept.code} value={dept.name}>
                              {dept.name}
                            </option>
                          ))}
                          <option value="OTHER">Other (Specify Department)</option>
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

                    {mentorDeptSelect === 'OTHER' && (
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Custom Department Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Biotechnology / Robotics & AI"
                          value={customDepartment}
                          onChange={(e) => setCustomDepartment(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-medium"
                        />
                      </div>
                    )}

                    {/* 5. Official Email & 6. Contact Phone */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Official Email *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="faculty@college.edu"
                          value={mentorEmail}
                          onChange={(e) => setMentorEmail(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs font-medium"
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

                    {/* 7. Choose Faculty Login ID */}
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                        Choose Faculty Login ID *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. prof_rajesh"
                        value={mentorLoginId}
                        onChange={(e) => setMentorLoginId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white font-mono text-xs"
                      />
                    </div>

                    {/* 8. Password & 9. Confirm Password */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
                          Password *
                        </label>
                        <input
                          type="password"
                          required
                          placeholder="Min 6 characters"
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
                          placeholder="Re-enter password"
                          value={mentorConfirmPassword}
                          onChange={(e) => setMentorConfirmPassword(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full mt-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-xs uppercase tracking-wider"
                    >
                      <span>
                        {isSubmitting
                          ? 'Registering Faculty Account...'
                          : 'Register Faculty Mentor Account'}
                      </span>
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
              Digital Mentor–Mentee Academic System · Multi-College Mentoring Platform
            </span>
          </div>
          <div className="flex items-center gap-6 text-slate-500 flex-wrap">
            <span>Role-Based Access Control</span>
            <span>·</span>
            <span>Encrypted Credentials</span>
            <span>·</span>
            <span>Read-Only Student Portal</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
