import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { MainAdminDashboard } from './views/MainAdmin/MainAdminDashboard';
import { DeptAdminDashboard } from './views/DeptAdmin/DeptAdminDashboard';
import { MentorDashboard } from './views/Mentor/MentorDashboard';
import { StudentDashboard } from './views/Student/StudentDashboard';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled app error:', error, errorInfo);
  }

  handleReset = () => {
    try {
      localStorage.removeItem('DIGITAL_MENTOR_USER_SESSION');
      localStorage.removeItem('DIGITAL_MENTOR_MENTEE_STORE_V1');
    } catch {}
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Something went wrong</h2>
            <p className="text-sm text-slate-600">
              An unexpected error occurred while loading this view. You can reload or reset stored cache.
            </p>
            {this.state.error && (
              <pre className="text-left text-xs bg-slate-100 p-3 rounded-lg overflow-auto max-h-32 text-rose-700">
                {this.state.error.message}
              </pre>
            )}
            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 px-4 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 text-sm"
              >
                Reload Application
              </button>
              <button
                onClick={this.handleReset}
                className="w-full py-2 px-4 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 text-xs flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Cache & Return to Login
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const { currentUser, currentRole } = useApp();

  // If no user is logged in, show manual Login/Registration page
  if (!currentUser) {
    return <LoginPage />;
  }

  // Render role-specific dashboard
  const renderDashboard = () => {
    switch (currentRole) {
      case 'MAIN_ADMIN':
        return <MainAdminDashboard />;
      case 'DEPT_ADMIN':
        return <DeptAdminDashboard />;
      case 'FACULTY_MENTOR':
        return <MentorDashboard />;
      case 'STUDENT':
        return <StudentDashboard />;
      default:
        return <LoginPage />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20 flex flex-col text-slate-900 font-sans selection:bg-blue-600 selection:text-white">
      <Navbar />
      <main className="flex-1">
        {renderDashboard()}
      </main>
      <footer className="no-print py-4 border-t border-indigo-100/80 bg-white/90 text-center text-xs text-slate-500">
        Digital Mentor–Mentee Management System • Academic Mentoring & Student Portfolio
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}

