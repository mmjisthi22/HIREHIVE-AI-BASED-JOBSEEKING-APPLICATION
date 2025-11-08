import FindJobs from "./pages/Find-Jobs";
import "./App.css";
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import JobDetails from "./pages/JobDetails";
import Login from "./pages/Login";
import VerifyEmail from "./pages/VerifyEmail";
import Profile from "./pages/Profile";
import Custom_Profile from "./pages/Custom_Profile";
import NavigationBar from "./components/NavigationBar";
import Job_Seeker_Profile from "./pages/Job_Seeker_Profile";
import Custom_Profile_Employee from "./pages/Custom_Profile_Employee";
import Employer_Profile from "./pages/Employer_Profile";
import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import AI_Tools from "./pages/AI_Tools";
import Job_Seeker_Nortification from "./pages/Job_Seeker_Nortification";
import Job_Management from "./pages/Job_Management";
import Applicants_Management from "./pages/Applicants_Management";
import Analytics from "./pages/Analytics";
import My_Applications from "./pages/My_Application"

// Component to check if user has profile
const ProfileCheck = ({ children }) => {
  const { user } = useAuth();
  const [hasProfile, setHasProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkProfile = async () => {
      if (user) {
        try {
          if (user.role === 'jobseeker') {
            const { data, error } = await supabase
              .from('Job_Seekers')
              .select('id')
              .eq('user_id', user.id)
              .single();
            setHasProfile(!!data && !error);
          } else if (user.role === 'employer') {
            const { data, error } = await supabase
              .from('Employers')
              .select('EmployerID')
              .eq('User_id', user.id)
              .single();
            setHasProfile(!!data && !error);
          } else {
            setHasProfile(true); // For other roles or no specific profile needed
          }
        } catch (error) {
          setHasProfile(false);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    };

    checkProfile();
  }, [user]);

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>;
  }

  // If user is logged in but doesn't have a profile, redirect to appropriate profile creation
  if (user && user.role === 'jobseeker' && !hasProfile) {
    return <Navigate to="/custom-profile" replace />;
  }

  if (user && user.role === 'employer' && !hasProfile) {
    return <Navigate to="/custom-profile-employee" replace />;
  }

  return children;
};

function App() {
  return (
    <>
      <AuthProvider>
        <Router>
          <div className="flex flex-col min-h-screen">
            <NavigationBar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/profile" element={
                  <ProfileCheck>
                    <Profile />
                  </ProfileCheck>
                } />
                <Route path="/jobs" element={<FindJobs />} />
                <Route path="/jobs/:id" element={<JobDetails />} />
                <Route path="/custom-profile" element={<Custom_Profile/>} />
                <Route path="/custom-profile-employee" element={<Custom_Profile_Employee/>}/>
                <Route path="/jobseeker-profile" element={
                  <ProfileCheck>
                    <Job_Seeker_Profile/>
                  </ProfileCheck>
                }/>
                <Route path="/employer-profile" element={
                  <ProfileCheck>
                    <Employer_Profile/>
                  </ProfileCheck>
                }/>
                {/* Add new routes for the navigation items */}
                <Route path="/my-applications" element={
                  <ProfileCheck>
                    <My_Applications/>
                  </ProfileCheck>
                } />
                <Route path="/ai-tools" element={
                  <ProfileCheck>
                    <AI_Tools/>
                  </ProfileCheck>
                } />
                <Route path="/jobseeker-notifications" element={
                  <ProfileCheck>
                    <Job_Seeker_Nortification/>
                  </ProfileCheck>
                } />
                <Route path="/job-management" element={
                  <ProfileCheck>
                    <Job_Management/>
                  </ProfileCheck>
                } />
                <Route path="/applicants-management" element={
                  <ProfileCheck>
                    <Applicants_Management/>
                  </ProfileCheck>
                } />
                <Route path="/analytics" element={
                  <ProfileCheck>
                    <Analytics/>
                  </ProfileCheck>
                } />
              </Routes>
            </main>
          </div>
        </Router>
      </AuthProvider>
    </>
  );
}

export default App;