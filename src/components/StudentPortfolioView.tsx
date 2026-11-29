import React from 'react';
import { Student, Mentor, Department, Branch, Batch, ExtraActivity, MentoringSession, ActionPlan, RiskAnalysis } from '../types';
import { Award, CheckCircle2, Calendar, BookOpen, GraduationCap, Printer, ShieldCheck, Mail, Phone, ExternalLink } from 'lucide-react';

interface StudentPortfolioViewProps {
  student: Student;
  mentor?: Mentor;
  department?: Department;
  branch?: Branch;
  batch?: Batch;
  activities: ExtraActivity[];
  attendanceStats: { overallPercentage: number; subjects: any[] };
  riskAnalysis: RiskAnalysis;
  mentoringSessions: MentoringSession[];
  actionPlans: ActionPlan[];
  onClose?: () => void;
}

export const StudentPortfolioView: React.FC<StudentPortfolioViewProps> = ({
  student,
  mentor,
  department,
  branch,
  batch,
  activities,
  attendanceStats,
  riskAnalysis,
  mentoringSessions,
  actionPlans,
  onClose,
}) => {
  // Only verified/approved activities appear in the official digital portfolio (Section 21 & 30)
  const approvedActivities = activities.filter((a) => a.studentId === student.id && a.status === 'Approved');

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden max-w-4xl mx-auto my-6 print:m-0 print:border-none print:shadow-none">
      {/* Top Action Bar (hidden on print) */}
      <div className="no-print bg-slate-900 text-white px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-indigo-400" />
          <span className="font-semibold text-sm tracking-wide">DIGITAL STUDENT PORTFOLIO (VTU COMPLIANT)</span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-3.5 py-1.5 rounded-lg shadow-xs transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Main Portfolio Document */}
      <div className="p-8 space-y-8 font-sans">
        {/* Institutional Header */}
        <div className="border-b-2 border-slate-800 pb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
            Visvesvaraya College of Engineering & Technology
          </h1>
          <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mt-1">
            Department of {department?.name || 'Information Science & Engineering'}
          </p>
          <div className="inline-block mt-3 px-3 py-1 bg-slate-100 rounded text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Verified Digital Student Portfolio • Academic Year 2025–2026
          </div>
        </div>

        {/* Student Profile Card */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-5 bg-slate-50 rounded-xl border border-slate-200">
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-slate-900">{student.name}</h2>
              <span className="font-mono text-sm font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded">
                {student.usn}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-600 pt-2">
              <div>
                <span className="font-medium text-slate-400">Department:</span> {department?.name} ({department?.code})
              </div>
              <div>
                <span className="font-medium text-slate-400">Batch:</span> {batch?.name || '2023–2027'} (Sem {student.semester})
              </div>
              <div>
                <span className="font-medium text-slate-400">Section:</span> Section {student.sectionId.includes('b') ? 'B' : 'A'}
              </div>
              <div>
                <span className="font-medium text-slate-400">Admission Date:</span> {student.admissionDate}
              </div>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" /> {student.email}
              </div>
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> {student.phone}
              </div>
            </div>
          </div>

          <div className="p-4 bg-white rounded-lg border border-slate-200 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Official Faculty Mentor</p>
              <h3 className="text-sm font-bold text-slate-800 mt-1">{mentor?.name || 'Unassigned'}</h3>
              <p className="text-xs text-slate-500">{mentor?.designation || 'Faculty'}</p>
              <p className="text-xs text-slate-500 mt-1">{mentor?.email}</p>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Verified Department Mentorship
            </div>
          </div>
        </div>

        {/* Academic Performance Summary (Section 22) */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-3 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" /> Academic & Attendance Performance
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs font-medium text-slate-500 uppercase">Overall Attendance</p>
              <p className={`text-2xl font-bold mt-1 ${attendanceStats.overallPercentage >= 75 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {attendanceStats.overallPercentage}%
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Min VTU Rule: 75%</p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs font-medium text-slate-500 uppercase">Internal Assessment Avg</p>
              <p className="text-2xl font-bold text-indigo-700 mt-1">
                {riskAnalysis.iaAverage}%
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Current Semester IA</p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs font-medium text-slate-500 uppercase">Academic Standing</p>
              <p className={`text-lg font-bold mt-2 ${
                riskAnalysis.riskLevel === 'GREEN' ? 'text-emerald-600' : riskAnalysis.riskLevel === 'YELLOW' ? 'text-amber-600' : 'text-rose-600'
              }`}>
                {riskAnalysis.riskLevel === 'GREEN' ? 'Good Standing' : riskAnalysis.riskLevel === 'YELLOW' ? 'Under Monitoring' : 'Intervention Needed'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Trend: {riskAnalysis.trend}</p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs font-medium text-slate-500 uppercase">Verified Activities</p>
              <p className="text-2xl font-bold text-slate-800 mt-1">{approvedActivities.length}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Accreditation Points</p>
            </div>
          </div>
        </div>

        {/* Verified Extra Activities & Achievements (Section 20, 21, 30) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-600" /> Verified Achievements & Certifications
            </h3>
            <span className="text-xs text-slate-500">Only mentor-verified records included</span>
          </div>

          {approvedActivities.length === 0 ? (
            <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-500 text-xs">
              No extra activities officially verified yet for this student.
            </div>
          ) : (
            <div className="space-y-3">
              {approvedActivities.map((act) => (
                <div key={act.id} className="p-4 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${
                            act.activityType === 'Technical'
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : 'bg-purple-50 text-purple-800 border-purple-200'
                          }`}
                        >
                          {act.activityType || 'Technical'}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                          {act.category}
                        </span>
                        <h4 className="font-semibold text-slate-900 text-sm">{act.title}</h4>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{act.description}</p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                        <span>Event / Competition: <strong className="text-slate-600">{act.eventCompetitionName || act.organization || 'College Event'}</strong></span>
                        <span>Date of Participation: <strong className="text-slate-600">{act.dateOfParticipation || act.eventDate || act.issueDate}</strong></span>
                        {act.organization && act.organization !== act.eventCompetitionName && (
                          <span>Organization: <strong className="text-slate-600">{act.organization}</strong></span>
                        )}
                        {act.proofFileName && (
                          <span className="flex items-center gap-1 text-indigo-600">
                            <ExternalLink className="w-3 h-3" /> {act.proofFileName}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified by Mentor
                      </span>
                      {act.mentorRemarks && (
                        <p className="text-[11px] text-slate-500 italic mt-1 max-w-[220px]">
                          Mentor Feedback: {act.mentorRemarks}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mentoring & Action Plan Compliance (Section 23 & 24) */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-3 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" /> Mentoring & Developmental Goals
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">Recent Mentoring Sessions</h4>
              {mentoringSessions.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No recorded mentoring sessions yet.</p>
              ) : (
                <div className="space-y-2">
                  {mentoringSessions.slice(0, 2).map((s) => (
                    <div key={s.id} className="text-xs text-slate-600 border-b border-slate-200 pb-2 last:border-0">
                      <div className="flex justify-between font-semibold text-slate-800">
                        <span>Date: {s.date}</span>
                        <span className="text-slate-400 font-normal">Next: {s.followUpDate}</span>
                      </div>
                      <p className="mt-1 line-clamp-2">{s.discussion}</p>
                      <p className="text-slate-500 italic mt-0.5">Advice: {s.advice}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">Active Action Plans</h4>
              {actionPlans.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No active action plans assigned.</p>
              ) : (
                <div className="space-y-2">
                  {actionPlans.slice(0, 2).map((p) => (
                    <div key={p.id} className="text-xs text-slate-600 border-b border-slate-200 pb-2 last:border-0">
                      <div className="flex justify-between font-semibold text-slate-800">
                        <span>Target: {p.targetDate}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {p.status}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-slate-700">{p.problem}</p>
                      <p className="text-slate-500 mt-0.5">Action: {p.action}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Verification Signatures */}
        <div className="pt-8 border-t border-slate-300 grid grid-cols-3 text-center text-xs text-slate-600">
          <div>
            <div className="h-10"></div>
            <div className="border-t border-slate-400 pt-1 font-semibold text-slate-800">{student.name}</div>
            <p className="text-[11px] text-slate-500">Student Signature</p>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-slate-400 pt-1 font-semibold text-slate-800">{mentor?.name || 'Faculty Mentor'}</div>
            <p className="text-[11px] text-slate-500">Mentor Verification</p>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-slate-400 pt-1 font-semibold text-slate-800">{department?.headOfDepartment || 'Head of Department'}</div>
            <p className="text-[11px] text-slate-500">HOD Endorsement</p>
          </div>
        </div>

        {/* Timestamp */}
        <div className="text-center text-[10px] text-slate-400 pt-4 border-t border-slate-100">
          Generated automatically by Digital Mentor–Mentee System on {new Date().toLocaleDateString()} • System Reference: {student.usn}-{Date.now().toString().slice(-6)}
        </div>
      </div>
    </div>
  );
};
