import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  GraduationCap,
  Bell,
  LogOut,
  RotateCcw,
  Shield,
  Briefcase,
  UserCheck,
  User,
  ChevronDown,
  AlertTriangle,
  Info,
  CheckCircle2,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    currentRole,
    departments,
    notifications,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
    resetAllDataToDefaults,
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Filter relevant notifications for current user/role
  const userNotifications = notifications.filter((n) => {
    if (n.targetUserId && currentUser && n.targetUserId === currentUser.id) return true;
    if (n.targetRole && currentRole === n.targetRole) {
      if (n.departmentId && currentUser?.departmentId && n.departmentId !== currentUser.departmentId) {
        return false;
      }
      return true;
    }
    if (!n.targetUserId && !n.targetRole) return true;
    return false;
  });

  const unreadCount = userNotifications.filter((n) => !n.read).length;

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'MAIN_ADMIN':
        return { label: 'Main Admin', color: 'bg-slate-800 text-rose-300 border-rose-500/30', icon: Shield };
      case 'DEPT_ADMIN':
        return { label: 'Department Admin', color: 'bg-slate-800 text-purple-300 border-purple-500/30', icon: Briefcase };
      case 'FACULTY_MENTOR':
        return { label: 'Faculty Mentor', color: 'bg-slate-800 text-blue-300 border-blue-500/30', icon: UserCheck };
      case 'STUDENT':
        return { label: 'Student / Mentee', color: 'bg-slate-800 text-emerald-300 border-emerald-500/30', icon: GraduationCap };
      default:
        return { label: role, color: 'bg-slate-800 text-slate-300 border-slate-700', icon: User };
    }
  };

  const badge = currentRole ? getRoleBadge(currentRole) : null;
  const RoleIcon = badge ? badge.icon : User;

  const currentDept = departments.find((d) => d.id === currentUser?.departmentId);

  return (
    <header className="no-print bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 border-b border-indigo-900/60 sticky top-0 z-40 shadow-md shadow-indigo-950/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand & Department */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-sm shrink-0 border border-blue-400/20">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base text-white tracking-tight">
                Digital Mentor–Mentee System
              </span>
            </div>
            <p className="text-xs text-slate-300 font-medium">
              {currentDept ? `${currentDept.name} (${currentDept.code})` : 'College Academic Mentoring Portal'}
            </p>
          </div>
        </div>

        {/* Right: Role indicator, Notifications, Profile */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Current Role Badge */}
          {badge && (
            <div className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${badge.color}`}>
              <RoleIcon className="w-3.5 h-3.5" />
              <span>{badge.label}</span>
            </div>
          )}

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-slate-800 uppercase tracking-wider">
                      System Notifications
                    </span>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-xs text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {userNotifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No notifications at this time.
                    </div>
                  ) : (
                    userNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => markNotificationRead(notif.id)}
                        className={`p-3.5 hover:bg-slate-50 cursor-pointer transition-colors ${
                          !notif.read ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {notif.type === 'ALERT' && <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
                          {notif.type === 'WARNING' && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
                          {notif.type === 'SUCCESS' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
                          {notif.type === 'INFO' && <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />}
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold text-slate-800">{notif.title}</h4>
                              <span className="text-[10px] text-slate-400">{notif.createdAt.slice(11, 16)}</span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">{notif.message}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile & Logout */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 p-1.5 pl-2.5 rounded-lg hover:bg-slate-800 transition-colors border border-slate-700 bg-slate-800/60 cursor-pointer text-slate-200"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                {currentUser?.name.charAt(0) || 'U'}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-white truncate max-w-[140px]">
                  {currentUser?.name || 'User'}
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  {currentUser?.loginId}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 py-1.5">
                <div className="px-4 py-2.5 border-b border-slate-100 text-xs">
                  <p className="font-semibold text-slate-800">{currentUser?.name}</p>
                  <p className="text-slate-500 truncate text-[11px]">{currentUser?.email}</p>
                  <span className="inline-block mt-1 font-mono text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold border border-blue-100">
                    {badge?.label || currentUser?.role}
                  </span>
                </div>

                {(currentRole === 'MAIN_ADMIN' || currentRole === 'DEPT_ADMIN') && (
                  <div className="py-1 border-b border-slate-100">
                    <button
                      onClick={() => {
                        if (confirm('Reset system data back to pristine seed defaults?')) {
                          resetAllDataToDefaults();
                          setShowProfileMenu(false);
                        }
                      }}
                      className="w-full px-4 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-50 flex items-center gap-2 font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                      Reset Initial Data
                    </button>
                  </div>
                )}

                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                  }}
                  className="w-full px-4 py-2 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
