import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { isAppwriteConfigured } from '../lib/appwrite';
import {
  getJobSeekerByUserId,
  getEmployerByUserId,
  countUnreadNotificationsForUser,
  subscribeToNotifications,
} from '../services/appwriteDb';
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
  ChevronDown,
  ArrowRight,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import Logo from '../assets/logo.svg';

const NAV_ITEMS_BY_ROLE = {
  guest: [
    { to: '/', label: 'Home', icon: Home },
    { to: '/jobs', label: 'Find Jobs', icon: Briefcase },
  ],
  jobseeker: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/jobs', label: 'Find Jobs', icon: Briefcase },
    { to: '/my-applications', label: 'Applications', icon: FileText },
    { to: '/ai-tools', label: 'AI Tools', icon: Cpu },
  ],
  employer: [
    { to: '/analytics', label: 'Dashboard', icon: BarChart3 },
    { to: '/job-management', label: 'Manage Jobs', icon: Briefcase },
    { to: '/applicants-management', label: 'Applicants', icon: FileText },
    { to: '/jobs', label: 'Job Board', icon: Home },
  ],
  admin: [
    { to: '/admin', label: 'Admin Console', icon: ShieldCheck },
    { to: '/jobs', label: 'Job Board', icon: Briefcase },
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

  useEffect(() => {
    setMobileMenuOpen(false);
    setShowDropdown(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;

    const fetchProfileMeta = async () => {
      if (!user || !isAppwriteConfigured) {
        if (active) {
          setProfilePhoto(null);
          setDisplayName('');
        }
        return;
      }

      try {
        if (user.role === 'jobseeker') {
          const data = await getJobSeekerByUserId(user.id);
          if (active) {
            setProfilePhoto(data?.profile_photo || null);
            setDisplayName(data?.full_name || user.full_name || user.email?.split('@')[0] || '');
          }
        } else if (user.role === 'employer') {
          const data = await getEmployerByUserId(user.id);
          if (active) {
            setProfilePhoto(data?.Logo || null);
            setDisplayName(data?.CompanyName || user.full_name || user.email?.split('@')[0] || '');
          }
        }
      } catch (error) {
        console.error('Error fetching profile metadata:', error);
      }
    };

    fetchProfileMeta();
    return () => {
      active = false;
    };
  }, [user, location.pathname]);

  useEffect(() => {
    if (!user || !isAppwriteConfigured) {
      setNotificationCount(0);
      return undefined;
    }

    let active = true;

    const fetchNotificationCount = async () => {
      try {
        let seekerId = null;
        if (user.role === 'jobseeker') {
          const jobSeekerData = await getJobSeekerByUserId(user.id);
          seekerId = jobSeekerData?.id || null;
        }
        const count = await countUnreadNotificationsForUser(user.id, user.role, seekerId);
        if (active) setNotificationCount(count);
      } catch (error) {
        console.error('Error fetching notification count:', error);
        if (active) setNotificationCount(0);
      }
    };

    fetchNotificationCount();

    const unsubscribe = subscribeToNotifications(() => {
      fetchNotificationCount();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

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

  const roleKey = !user
    ? 'guest'
    : user.role === 'admin'
      ? 'admin'
      : user.role === 'employer'
        ? 'employer'
        : 'jobseeker';
  const navItems = NAV_ITEMS_BY_ROLE[roleKey] || NAV_ITEMS_BY_ROLE.guest;

  const isActivePath = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const mobileLinkClass = (path) =>
    `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActivePath(path)
        ? 'bg-[#EDF7F2] text-[#2D8A68] font-semibold'
        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
    }`;

  const shortDisplayName = (displayName || user?.full_name || user?.email?.split('@')[0] || 'Account')
    .slice(0, 18)
    .toUpperCase();

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-40 w-full bg-white border-b border-gray-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo (Original HireHive SVG) */}
        <Link to="/" className="flex items-center shrink-0 focus:outline-none">
          <img src={Logo} alt="HireHive" className="h-7 sm:h-8 w-auto" />
        </Link>

        {/* Center Uppercase Nav Tabs with Emerald Active Underline */}
        <div className="hidden md:flex items-center h-full gap-6 lg:gap-8">
          {navItems.map((item) => {
            const active = isActivePath(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative h-full inline-flex items-center text-xs font-semibold tracking-wider uppercase transition-colors ${
                  active ? 'text-gray-900' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#2D8A68] rounded-t-full"
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* Right Actions (User dropdown + Emerald Outlined CTA matching reference UI) */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          {!user ? (
            <>
              <Link
                to="/login"
                className="text-xs font-semibold tracking-wider uppercase text-gray-700 hover:text-[#2D8A68] transition-colors px-2 py-2"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#2D8A68] border border-[#2D8A68]/60 rounded-lg hover:bg-[#EDF7F2] transition-colors"
              >
                <span>Company / Join</span>
                <ArrowRight size={14} />
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/notifications"
                className={`relative p-2 rounded-lg transition-colors ${
                  isActivePath('/notifications') || isActivePath('/jobseeker-notifications')
                    ? 'bg-[#EDF7F2] text-[#2D8A68]'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                }`}
                title="Notifications"
                aria-label={`Notifications${notificationCount > 0 ? ` (${notificationCount} unread)` : ''}`}
              >
                <Bell size={18} />
                {notificationCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 bg-[#E11D48] text-white text-[10px] leading-none rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center font-bold">
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </span>
                )}
              </Link>

              {/* Uppercase Username Dropdown */}
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowDropdown((prev) => !prev)}
                  aria-expanded={showDropdown}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs font-semibold tracking-wider uppercase text-gray-800 hover:text-[#2D8A68] transition-colors"
                >
                  {profilePhoto && (
                    <img
                      src={profilePhoto}
                      alt={displayName || 'Profile'}
                      className="w-6 h-6 rounded-full object-cover border border-gray-200"
                    />
                  )}
                  <span className="max-w-[140px] truncate">{shortDisplayName}</span>
                  <ChevronDown
                    size={14}
                    className={`text-gray-500 transition-transform ${showDropdown ? 'rotate-180' : ''}`}
                  />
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
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-[#EDF7F2] hover:text-[#2D8A68] transition-colors"
                          >
                            <User size={15} />
                            My Profile
                          </Link>
                          <Link
                            to="/my-applications"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-[#EDF7F2] hover:text-[#2D8A68] transition-colors"
                          >
                            <FileText size={15} />
                            My Applications
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            to="/employer-profile"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-[#EDF7F2] hover:text-[#2D8A68] transition-colors"
                          >
                            <Building size={15} />
                            Company Profile
                          </Link>
                          <Link
                            to="/job-management"
                            role="menuitem"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-[#EDF7F2] hover:text-[#2D8A68] transition-colors"
                          >
                            <Briefcase size={15} />
                            Manage Jobs
                          </Link>
                        </>
                      )}
                      <Link
                        to="/profile"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-[#EDF7F2] hover:text-[#2D8A68] transition-colors"
                      >
                        <Settings size={15} />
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
                        <LogOut size={15} />
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Outlined Emerald Action Button */}
              <Link
                to={
                  user.role === 'admin'
                    ? '/admin'
                    : user.role === 'employer'
                      ? '/employer-profile'
                      : '/jobseeker-profile'
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#2D8A68] border border-[#2D8A68]/60 rounded-lg hover:bg-[#EDF7F2] transition-colors"
              >
                <span>
                  {user.role === 'admin' ? 'Admin' : user.role === 'employer' ? 'Company' : 'Profile'}
                </span>
                <ArrowRight size={14} />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-2">
          {user && (
            <Link
              to="/notifications"
              className="relative p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
              aria-label={`Notifications${notificationCount > 0 ? ` (${notificationCount} unread)` : ''}`}
            >
              <Bell size={19} />
              {notificationCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#E11D48] text-white text-[10px] leading-none rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center font-bold">
                  {notificationCount > 9 ? '9+' : notificationCount}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="p-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 pt-3 pb-4 shadow-md animate-slide-down">
          {user && (
            <div className="flex items-center gap-3 px-3 py-2.5 mb-2 rounded-xl bg-[#F8F9FA] border border-gray-100">
              <div className="w-9 h-9 rounded-full border border-[#2D8A68]/40 overflow-hidden bg-white flex items-center justify-center shrink-0">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={displayName || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={17} className="text-[#2D8A68]" />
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
                  <IconComponent size={17} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {user?.role === 'jobseeker' && (
              <>
                <Link to="/jobseeker-profile" className={mobileLinkClass('/jobseeker-profile')}>
                  <User size={17} />
                  <span>My Profile</span>
                </Link>
                <Link
                  to="/jobseeker-notifications"
                  className={mobileLinkClass('/jobseeker-notifications')}
                >
                  <Bell size={17} />
                  <span className="flex-1">Notifications</span>
                  {notificationCount > 0 && (
                    <span className="bg-[#E11D48] text-white text-xs rounded-full px-2 py-0.5 font-semibold">
                      {notificationCount}
                    </span>
                  )}
                </Link>
              </>
            )}

            {user?.role === 'employer' && (
              <Link to="/employer-profile" className={mobileLinkClass('/employer-profile')}>
                <Building size={17} />
                <span>Company Profile</span>
              </Link>
            )}

            {user && (
              <Link to="/profile" className={mobileLinkClass('/profile')}>
                <Settings size={17} />
                <span>Account &amp; Security</span>
              </Link>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-gray-200">
            {!user ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/login"
                  className="text-center px-4 py-2.5 text-sm font-medium text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="text-center px-4 py-2.5 text-sm font-semibold bg-[#2D8A68] text-white rounded-lg hover:bg-[#237154] transition-colors"
                >
                  Join Now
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
