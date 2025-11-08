import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../supabaseClient";
import { Bell, LogOut, User, Home, Briefcase, FileText, Cpu, Building, BarChart3 } from "lucide-react";
import Logo from "../assets/logo.svg";
import "../pages/spacing-utilities.css";

function NavigationBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);

  useEffect(() => {
    const fetchProfilePhoto = async () => {
      if (!user) return;

      try {
        if (user.role === "jobseeker") {
          const { data } = await supabase
            .from("Job_Seekers")
            .select("profile_photo, full_name")
            .eq("user_id", user.id)
            .single();

          if (data?.profile_photo) setProfilePhoto(data.profile_photo);
        } else if (user.role === "employer") {
          const { data } = await supabase
            .from("Employers")
            .select("Logo, CompanyName")
            .eq("User_id", user.id)
            .single();

          if (data?.Logo) setProfilePhoto(data.Logo);
        }
      } catch (error) {
        console.error("Error fetching profile photo:", error);
      }
    };

    fetchProfilePhoto();
  }, [user]);

  // Fetch notification count for job seekers
  useEffect(() => {
    const fetchNotificationCount = async () => {
      if (!user || user.role !== "jobseeker") return;

      try {
        const { data: jobSeekerData } = await supabase
          .from("Job_Seekers")
          .select("id")
          .eq("user_id", user.id)
          .single();

        if (jobSeekerData) {
          const { count, error } = await supabase
            .from("Notifications")
            .select("*", { count: 'exact', head: true })
            .eq("Job_Seeker_id", jobSeekerData.id)
            .eq("Viewed", false);

          if (!error && count !== null) {
            setNotificationCount(count);
          } else {
            setNotificationCount(0);
          }
        }
      } catch (error) {
        console.error("Error fetching notification count:", error);
        setNotificationCount(0);
      }
    };

    fetchNotificationCount();

    // Set up real-time subscription for notifications
    if (user?.role === "jobseeker") {
      const subscription = supabase
        .channel('notifications')
        .on('postgres_changes', 
          { event: '*', schema: 'public', table: 'Notifications' }, 
          () => {
            fetchNotificationCount();
          }
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
    setShowDropdown(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDropdown && !event.target.closest(".profile-dropdown")) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showDropdown]);

  const isActivePath = (path) => {
    return location.pathname === path;
  };

  const navLinkClass = (path) => {
    const baseClass = "flex items-center gap-2 font-medium transition-colors duration-200";
    const activeClass = isActivePath(path) 
      ? "text-green-600" 
      : "text-gray-700 hover:text-gray-900";
    return `${baseClass} ${activeClass}`;
  };

  /* =============================
     GUEST NAVIGATION (Not Logged In)
  ============================== */
  if (!user) {
    return (
      <nav className="w-full bg-white border-b border-gray-200 py-4 px-6 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center">
            <img src={Logo} alt="HireHive" className="w-32 h-auto" />
          </Link>

          {/* Navigation Links */}
          <div className="flex items-center gap-8">
            <Link to="/" className={navLinkClass("/")}>
              <Home size={18} />
              Home
            </Link>
            <Link to="/jobs" className={navLinkClass("/jobs")}>
              <Briefcase size={18} />
              Jobs
            </Link>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="px-4 py-2 text-gray-900 border-2 border-gray-900 rounded-lg hover:bg-gray-900 hover:text-white transition-all duration-300 font-medium"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-green-400 hover:text-gray-900 transition-all duration-300 font-medium"
            >
              Register
            </Link>
          </div>
        </div>
      </nav>
    );
  }

  /* =============================
     JOB SEEKER NAVIGATION
  ============================== */
  if (user.role === "jobseeker") {
    return (
      <nav className="w-full bg-white border-b border-gray-200 py-4 px-6 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center">
            <img src={Logo} alt="HireHive" className="w-32 h-auto" />
          </Link>

          {/* Navigation Links */}
          <div className="flex items-center gap-8">
            <Link to="/jobseeker-profile" className={navLinkClass("/jobseeker-profile")}>
              <User size={18} />
              Profile
            </Link>
            <Link to="/jobs" className={navLinkClass("/jobs")}>
              <Briefcase size={18} />
              Jobs
            </Link>
            <Link to="/my-applications" className={navLinkClass("/my-applications")}>
              <FileText size={18} />
              Applications
            </Link>
            <Link to="/ai-tools" className={navLinkClass("/ai-tools")}>
              <Cpu size={18} />
              AI Tools
            </Link>
          </div>

          {/* Right Side */}
          <div className="flex items-center gap-6">
            {/* Notification with badge */}
            <Link
              to="/jobseeker-notifications"
              className="relative p-2 text-gray-600 hover:text-gray-900 transition-colors duration-200"
              title="Notifications"
            >
              <Bell size={22} />
              {notificationCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold animate-pulse">
                  {notificationCount > 9 ? '9+' : notificationCount}
                </span>
              )}
            </Link>

            {/* Profile Dropdown */}
            <div className="relative profile-dropdown">
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="flex items-center gap-3 focus:outline-none hover:opacity-80 transition-opacity"
              >
                <div className="w-10 h-10 rounded-full border-2 border-green-400 overflow-hidden bg-gray-200 flex items-center justify-center shadow-sm">
                  {profilePhoto ? (
                    <img
                      src={profilePhoto}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={20} className="text-gray-400" />
                  )}
                </div>
              </button>

              {/* Dropdown */}
              {showDropdown && (
                <div className="absolute right-0 mt-3 w-56 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-medium text-gray-900">Welcome back!</p>
                    <p className="text-sm text-gray-500 truncate">{user.email}</p>
                  </div>
                  
                  <div className="py-1">
                    <Link
                      to="/jobseeker-profile"
                      className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                      onClick={() => setShowDropdown(false)}
                    >
                      <User size={16} />
                      My Profile
                    </Link>
                    
                    <Link
                      to="/my-applications"
                      className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                      onClick={() => setShowDropdown(false)}
                    >
                      <FileText size={16} />
                      My Applications
                    </Link>
                  </div>
                  
                  <div className="border-t border-gray-100 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2 text-left text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                    >
                      <LogOut size={16} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
    );
  }

  /* =============================
     EMPLOYER NAVIGATION
  ============================== */
  if (user.role === "employer") {
    return (
      <nav className="w-full bg-white border-b border-gray-200 py-4 px-6 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center">
            <img src={Logo} alt="HireHive" className="w-32 h-auto" />
          </Link>

          {/* Navigation Links */}
          <div className="flex items-center gap-8">
            <Link to="/employer-profile" className={navLinkClass("/employer-profile")}>
              <Building size={18} />
              Profile
            </Link>
            <Link to="/job-management" className={navLinkClass("/job-management")}>
              <Briefcase size={18} />
              Jobs
            </Link>
            <Link to="/applicants-management" className={navLinkClass("/applicants-management")}>
              <FileText size={18} />
              Applicants
            </Link>
            <Link to="/analytics" className={navLinkClass("/analytics")}>
              <BarChart3 size={18} />
              Analytics
            </Link>
          </div>

          {/* Right Side */}
          <div className="flex items-center">
            <div className="relative profile-dropdown">
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="flex items-center gap-3 focus:outline-none hover:opacity-80 transition-opacity"
              >
                <div className="w-10 h-10 rounded-full border-2 border-green-400 overflow-hidden bg-gray-200 flex items-center justify-center shadow-sm">
                  {profilePhoto ? (
                    <img
                      src={profilePhoto}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={20} className="text-gray-400" />
                  )}
                </div>
              </button>

              {showDropdown && (
                <div className="absolute right-0 mt-3 w-56 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-medium text-gray-900">Employer Account</p>
                    <p className="text-sm text-gray-500 truncate">{user.email}</p>
                  </div>
                  
                  <div className="py-1">
                    <Link
                      to="/employer-profile"
                      className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                      onClick={() => setShowDropdown(false)}
                    >
                      <Building size={16} />
                      Company Profile
                    </Link>
                    
                    <Link
                      to="/job-management"
                      className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                      onClick={() => setShowDropdown(false)}
                    >
                      <Briefcase size={16} />
                      Manage Jobs
                    </Link>
                  </div>
                  
                  <div className="border-t border-gray-100 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2 text-left text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                    >
                      <LogOut size={16} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
    );
  }

  return null;
}

export default NavigationBar;