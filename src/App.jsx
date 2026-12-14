import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import ErrorBoundary from './components/ErrorBoundary';
import NavigationBar from './components/NavigationBar';
import ProtectedRoute from './components/ProtectedRoute';
import LoadingSpinner from './components/LoadingSpinner';
import { isAppwriteConfigured, appwriteConfigError } from './lib/appwrite';
import { AlertTriangle } from 'lucide-react';

// Route-level code splitting for faster initial page load
const Home = lazy(() => import('./pages/Home'));
const FindJobs = lazy(() => import('./pages/Find-Jobs'));
const JobDetails = lazy(() => import('./pages/JobDetails'));
const Login = lazy(() => import('./pages/Login'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const Profile = lazy(() => import('./pages/Profile'));
const CandidateDashboard = lazy(() => import('./pages/CandidateDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Custom_Profile = lazy(() => import('./pages/Custom_Profile'));
const Custom_Profile_Employee = lazy(() => import('./pages/Custom_Profile_Employee'));
const Job_Seeker_Profile = lazy(() => import('./pages/Job_Seeker_Profile'));
const Employer_Profile = lazy(() => import('./pages/Employer_Profile'));
const My_Applications = lazy(() => import('./pages/My_Application'));
const AI_Tools = lazy(() => import('./pages/AI_Tools'));
const Job_Seeker_Nortification = lazy(() => import('./pages/Job_Seeker_Nortification'));
const Job_Management = lazy(() => import('./pages/Job_Management'));
const Applicants_Management = lazy(() => import('./pages/Applicants_Management'));
const Analytics = lazy(() => import('./pages/Analytics'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <Router>
            <div className="flex flex-col min-h-screen bg-[#F8F9FA]">
              {!isAppwriteConfigured && (
                <div
                  role="alert"
                  className="bg-amber-50 border-b border-amber-300 px-4 py-3 text-amber-900 text-sm"
                >
                  <div className="max-w-7xl mx-auto flex items-start gap-2.5">
                    <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
                    <span>{appwriteConfigError}</span>
                  </div>
                </div>
              )}

              <NavigationBar />

              <main className="flex-1">
                <Suspense fallback={<LoadingSpinner fullScreen message="Loading page..." />}>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login initialMode="login" />} />
                    <Route path="/sign-in" element={<Login initialMode="login" />} />
                    <Route path="/register" element={<Login initialMode="register" />} />
                    <Route path="/sign-up" element={<Login initialMode="register" />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route path="/jobs" element={<FindJobs />} />
                    <Route path="/jobs/:id" element={<JobDetails />} />

                    {/* Authenticated Shared Routes (Any Role) */}
                    <Route
                      path="/profile"
                      element={
                        <ProtectedRoute requireProfile={false}>
                          <Profile />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/notifications"
                      element={
                        <ProtectedRoute requireProfile={false}>
                          <Job_Seeker_Nortification />
                        </ProtectedRoute>
                      }
                    />

                    {/* Administrator Route (Server-Verified RBAC) */}
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute allowedRoles={['admin']} requireProfile={false}>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />

                    {/* Job Seeker Routes */}
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['jobseeker']} requireProfile={true}>
                          <CandidateDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/custom-profile"
                      element={
                        <ProtectedRoute allowedRoles={['jobseeker']} requireProfile={false}>
                          <Custom_Profile />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/jobseeker-profile"
                      element={
                        <ProtectedRoute allowedRoles={['jobseeker']} requireProfile={true}>
                          <Job_Seeker_Profile />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/my-applications"
                      element={
                        <ProtectedRoute allowedRoles={['jobseeker']} requireProfile={true}>
                          <My_Applications />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/ai-tools"
                      element={
                        <ProtectedRoute allowedRoles={['jobseeker']} requireProfile={true}>
                          <AI_Tools />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/jobseeker-notifications"
                      element={
                        <ProtectedRoute allowedRoles={['jobseeker']} requireProfile={true}>
                          <Job_Seeker_Nortification />
                        </ProtectedRoute>
                      }
                    />

                    {/* Employer Routes */}
                    <Route
                      path="/custom-profile-employee"
                      element={
                        <ProtectedRoute allowedRoles={['employer']} requireProfile={false}>
                          <Custom_Profile_Employee />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/employer-profile"
                      element={
                        <ProtectedRoute allowedRoles={['employer']} requireProfile={true}>
                          <Employer_Profile />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/job-management"
                      element={
                        <ProtectedRoute allowedRoles={['employer']} requireProfile={true}>
                          <Job_Management />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/applicants-management"
                      element={
                        <ProtectedRoute allowedRoles={['employer']} requireProfile={true}>
                          <Applicants_Management />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/analytics"
                      element={
                        <ProtectedRoute allowedRoles={['employer']} requireProfile={true}>
                          <Analytics />
                        </ProtectedRoute>
                      }
                    />

                    {/* Fallback 404 Route */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
            </div>
          </Router>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
