import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase } from '../supabaseClient';
import {
  Bell,
  LogOut,
  User,
  Home,
  Briefcase,
  FileText,
  Cpu,
  Building,
  BarChart3,
  Menu,
  X,
  Settings,
} from 'lucide-react';
import Logo from '../assets/logo.svg';

const NAV_ITEMS_BY_ROLE = {
  guest: [
    { to: '/', label: 'Home', icon: Home },
    { to: '/jobs', label: 'Jobs', icon: Briefcase },
  ],
  jobseeker: [
    { to: '/jobseeker-profile', label: 'Profile', icon: User },
    { to: '/jobs', label: 'Jobs', icon: Briefcase },
    { to: '/my-applications', label: 'Applications', icon: FileText },
    { to: '/ai-tools', label: 'AI Tools', icon: Cpu },
  ],
  employer: [
    { to: '/employer-profile', label: 'Profile', icon: Building },
    { to: '/job-management', label: 'Jobs', icon: Briefcase },
    { to: '/applicants-management', label: 'Applicants', icon: FileText },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ],
};

function NavigationBar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);

  const [profilePhoto, setProfilePhoto] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setShowDropdown(false);
  }, [location.pathname]);

  // Fetch profile photo & reset on logout
  useEffect(() => {
    let active = true;

    const fetchProfileMeta = async () => {
      if (!user || !supabase) {
        if (active) {
          setProfilePhoto(null);
          setDisplayName('');
        }
        return;
      }

      try {
        if (user.role === 'jobseeker') {
          const { data } = await supabase
            .from('Job_Seekers')
            .select('profile_photo, full_name')
            .eq('user_id', user.id)
            .maybeSingle();

          if (active) {
            setProfilePhoto(data?.profile_photo || null);
            setDisplayName(data?.full_name || user.full_name || '');
          }
        } else if (user.role === 'employer') {
          const { data } = await supabase
            .from('Employers')
            .select('Logo, CompanyName')
            .eq('User_id', user.id)
            .maybeSingle();

          if (active) {
            setProfilePhoto(data?.Logo || null);
            setDisplayName(data?.CompanyName || user.full_name || '');
          }
        }
      } catch (error) {
        console.error('Error fetching profile photo:', error);
      }
    };

    fetchProfileMeta();
    return () => {
      active = false;
    };
  }, [user, location.pathname]);

  // Fetch unread notification count + realtime subscription for job seekers
  useEffect(() => {
    if (!user || user.role !== 'jobseeker' || !supabase) {
      setNotificationCount(0);
      return undefined;
    }

    let active = true;

    const fetchNotificationCount = async () => {
      try {
        const { data: jobSeekerData } = await supabase
          .from('Job_Seekers')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (!jobSeekerData || !active) {
          if (active) setNotificationCount(0);
          return;
        }

        const { count, error } = await supabase
          .from('Notifications')
          .select('*', { count: 'exact', head: true })
          .eq('Job_Seeker_id', jobSeekerData.id)
          .eq('Viewed', false);

        if (active) {
          setNotificationCount(!error && count !== null ? count : 0);
        }
      } catch (error) {
        console.error('Error fetching notification count:', error);
        if (active) setNotificationCount(0);
      }
    };

    fetchNotificationCount();

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'Notifications' },
        () => {
          fetchNotificationCount();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowDropdown(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    setShowDropdown(false);
    setMobileMenuOpen(false);
    await logout();
    toast.success('You have been signed out.');
    navigate('/');
  };

  const roleKey = !user ? 'guest' : user.role === 'employer' ? 'employer' : 'jobseeker';
  const navItems = NAV_ITEMS_BY_ROLE[roleKey] || NAV_ITEMS_BY_ROLE.guest;

  const isActivePath = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const desktopLinkClass = (path) =>
    `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200 ${
      isActivePath(path)
        ? 'bg-green-50 text-green-800 font-semibold'
        : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
    }`;

  const mobileLinkClass = (path) =>
    `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors duration-200 ${
      isActivePath(path)
        ? 'bg-green-50 text-green-800 font-semibold'
        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
    }`;

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-gray-200 shadow-xs"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center shrink-0 focus:outline-none">
          <img src={Logo} alt="HireHive" className="h-7 sm:h-8 w-auto" />
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden md:flex items-center gap-1 lg:gap-2">
          {navItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <Link key={item.to} to={item.to} className={desktopLinkClass(item.to)}>
                <IconComponent size={17} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Desktop Right Actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {!user ? (
            <>
              <Link
                to="/login"
                className="px-4 py-2 text-sm font-medium text-gray-900 border border-gray-900 rounded-lg hover:bg-gray-900 hover:text-white transition-colors duration-200"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 text-sm font-semibold bg-gray-900 text-white rounded-lg hover:bg-[#87ED82] hover:text-gray-900 transition-colors duration-200"
              >
                Register
              </Link>
            </>
          ) : (
            <>
              {user.role === 'jobseeker' && (
                <Link
                  to="/jobseeker-notifications"
                  className={`relative p-2 rounded-lg transition-colors duration-200 ${
                    isActivePath('/jobseeker-notifications')
                      ? 'bg-green-50 text-green-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                  title="Notifications"
                  aria-label={`Notifications${notificationCount > 0 ? ` (${notificationCount} unread)` : ''}`}
                >
                  <Bell size={20} />
                  {notificationCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-[10px] leading-none rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center font-bold">
                      {notificationCount > 9 ? '9+' : notificationCount}
                    </span>
                  )}
                </Link>
              )}

              {/* Profile Dropdown */}
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowDropdown((prev) => !prev)}
                  aria-expanded={showDropdown}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  className="flex items-center gap-2.5 p-1 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 transition-opacity hover:opacity-90"
                >
                  <div className="w-9 h-9 rounded-full border-2 border-[#87ED82] overflow-hidden bg-gray-100 flex items-center justify-center">
                    {profilePhoto ? (
                      <img
                        src={profilePhoto}
                        alt={displayName || 'Profile'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={18} className="text-gray-500" />
                    )}
                  </div>
                </button>

                {showDropdown && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50 animate-slide-down"
                  >
                    <div className="px-4 py-2.5 border-b border-gray-100">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {displayName || (user.role === 'employer' ? 'Employer Account' : 'Job Seeker')}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>

                    <div className="py-1">
                      {user.role === 'jobseeker' ? (
                        <>
                          <Link
                            to="/jobseeker-profile"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            <User size={16} />
                            My Profile
                          </Link>
                          <Link
                            to="/my-applications"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            <FileText size={16} />
                            My Applications
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            to="/employer-profile"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            <Building size={16} />
                            Company Profile
                          </Link>
                          <Link
                            to="/job-management"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            <Briefcase size={16} />
                            Manage Jobs
                          </Link>
                        </>
                      )}
                      <Link
                        to="/profile"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <Settings size={16} />
                        Account &amp; Security
                      </Link>
                    </div>

                    <div className="border-t border-gray-100 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut size={16} />
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Mobile Right Controls */}
        <div className="flex md:hidden items-center gap-2">
          {user?.role === 'jobseeker' && (
            <Link
              to="/jobseeker-notifications"
              className="relative p-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
              aria-label={`Notifications${notificationCount > 0 ? ` (${notificationCount} unread)` : ''}`}
            >
              <Bell size={20} />
              {notificationCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-red-600 text-white text-[10px] leading-none rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center font-bold">
                  {notificationCount > 9 ? '9+' : notificationCount}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="p-2 rounded-lg text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 pt-3 pb-4 shadow-md animate-slide-down">
          {user && (
            <div className="flex items-center gap-3 px-3 py-2.5 mb-2 rounded-xl bg-gray-50 border border-gray-100">
              <div className="w-10 h-10 rounded-full border-2 border-[#87ED82] overflow-hidden bg-gray-200 flex items-center justify-center shrink-0">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={displayName || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={18} className="text-gray-500" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {displayName || user.full_name || 'HireHive User'}
                </p>
                <p className="text-xs text-gray-500 truncate">{user.email}</p>
              </div>
            </div>
          )}

          <div className="space-y-1">
            {navItems.map((item) => {
              const IconComponent = item.icon;
              return (
                <Link key={item.to} to={item.to} className={mobileLinkClass(item.to)}>
                  <IconComponent size={18} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {user?.role === 'jobseeker' && (
              <Link
                to="/jobseeker-notifications"
                className={mobileLinkClass('/jobseeker-notifications')}
              >
                <Bell size={18} />
                <span className="flex-1">Notifications</span>
                {notificationCount > 0 && (
                  <span className="bg-red-600 text-white text-xs rounded-full px-2 py-0.5 font-semibold">
                    {notificationCount}
                  </span>
                )}
              </Link>
            )}

            {user && (
              <Link to="/profile" className={mobileLinkClass('/profile')}>
                <Settings size={18} />
                <span>Account &amp; Security</span>
              </Link>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-gray-200">
            {!user ? (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/login"
                  className="text-center px-4 py-2.5 text-sm font-medium text-gray-900 border border-gray-900 rounded-lg hover:bg-gray-900 hover:text-white transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="text-center px-4 py-2.5 text-sm font-semibold bg-gray-900 text-white rounded-lg hover:bg-[#87ED82] hover:text-gray-900 transition-colors"
                >
                  Register
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 transition-colors"
              >
                <LogOut size={16} />
                Logout
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

export default NavigationBar;
