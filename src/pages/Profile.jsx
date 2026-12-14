import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Shield,
  LogOut,
  User,
  Building2,
  CheckCircle2,
  Clock,
  Mail,
  KeyRound,
  Monitor,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { authService } from '../services/authService';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatDate } from '../utils/sanitize';

function Profile() {
  const { user, logout, forceLogout, sendVerificationEmail, updatePassword } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingId, setRevokingId] = useState(null);

  useEffect(() => {
    let active = true;
    const loadSessions = async () => {
      setLoadingSessions(true);
      const list = await authService.listSessions();
      if (active) {
        setSessions(list);
        setLoadingSessions(false);
      }
    };
    if (user) {
      loadSessions();
    }
    return () => {
      active = false;
    };
  }, [user]);

  const handleForceLogout = async () => {
    if (!user) return;
    setSigningOut(true);
    try {
      const result = await forceLogout();
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Signed out of all devices.');
        navigate('/login', { replace: true });
      }
    } finally {
      setSigningOut(false);
      setConfirmOpen(false);
    }
  };

  const handleSendVerification = async () => {
    setSendingVerify(true);
    try {
      const result = await sendVerificationEmail();
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Verification email sent! Please check your inbox.');
      }
    } finally {
      setSendingVerify(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const result = await updatePassword(passwordForm.oldPassword, passwordForm.newPassword);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Password updated successfully!');
        setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      }
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleRevokeSession = async (session) => {
    setRevokingId(session.$id);
    try {
      if (session.current) {
        await logout();
        toast.success('Current session ended.');
        navigate('/login', { replace: true });
        return;
      }

      const result = await authService.revokeSession(session.$id);
      if (result.error) {
        toast.error(result.error);
      } else {
        setSessions((prev) => prev.filter((s) => s.$id !== session.$id));
        toast.success('Session revoked.');
      }
    } finally {
      setRevokingId(null);
    }
  };

  if (!user) {
    return null;
  }

  const profileRoute = user.role === 'employer' ? '/employer-profile' : '/jobseeker-profile';
  const profileLabel = user.role === 'employer' ? 'View Company Profile' : 'View Job Seeker Profile';

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Account &amp; Security</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Manage your Appwrite account credentials, verification status, and active sessions.
            </p>
          </div>
          <Link
            to={profileRoute}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors"
          >
            {user.role === 'employer' ? <Building2 size={16} /> : <User size={16} />}
            {profileLabel}
          </Link>
        </div>

        {/* Account Information */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-6 space-y-6">
          <div className="border-b border-gray-200 pb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Account Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Full Name</div>
                <div className="mt-1 text-sm font-semibold text-gray-900">
                  {user.full_name || 'Not set'}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Email Address</div>
                <div className="mt-1 text-sm font-semibold text-gray-900 break-all">
                  {user.email}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Account Type</div>
                <div className="mt-1 text-sm font-semibold text-gray-900 capitalize">
                  {user.role === 'jobseeker' ? 'Job Seeker' : user.role || 'Not set'}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-gray-500">Email Verification</div>
                  <div
                    className={`mt-1 inline-flex items-center gap-1.5 text-sm font-semibold ${
                      user.email_verified ? 'text-[#2D8A68]' : 'text-amber-700'
                    }`}
                  >
                    {user.email_verified ? <CheckCircle2 size={15} /> : <Clock size={15} />}
                    {user.email_verified ? 'Verified' : 'Pending'}
                  </div>
                </div>
                {!user.email_verified && (
                  <button
                    type="button"
                    onClick={handleSendVerification}
                    disabled={sendingVerify}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-[#2D8A68] hover:bg-[#EDF7F2] transition-colors disabled:opacity-60"
                  >
                    <Mail size={13} />
                    {sendingVerify ? 'Sending...' : 'Verify'}
                  </button>
                )}
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Session Status</div>
                <div className="mt-1">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      user.is_logged_in
                        ? 'bg-[#EDF7F2] text-[#2D8A68]'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {user.is_logged_in ? 'Active Session' : 'Signed Out'}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Last Login</div>
                <div className="mt-1 text-sm font-medium text-gray-900">
                  {formatDate(
                    user.last_login,
                    { hour: '2-digit', minute: '2-digit' },
                    'Not recorded'
                  )}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100 sm:col-span-2">
                <div className="text-xs font-medium text-gray-500">Account Created</div>
                <div className="mt-1 text-sm font-medium text-gray-900">
                  {formatDate(user.created_at, {}, 'Not recorded')}
                </div>
              </div>
            </div>
          </div>

          {/* Change Password */}
          <div className="border-b border-gray-200 pb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <KeyRound size={18} className="text-[#2D8A68]" />
              Change Password
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mb-4">
              Use at least 8 characters including a letter and a number.
            </p>
            <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="password"
                placeholder="Current password"
                value={passwordForm.oldPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, oldPassword: e.target.value }))
                }
                autoComplete="current-password"
                required
                className="h-10 px-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#2D8A68]"
              />
              <input
                type="password"
                placeholder="New password"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                }
                autoComplete="new-password"
                required
                className="h-10 px-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#2D8A68]"
              />
              <input
                type="password"
                placeholder="Confirm new password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                }
                autoComplete="new-password"
                required
                className="h-10 px-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#2D8A68]"
              />
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="inline-flex items-center justify-center px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-sm font-semibold hover:bg-[#237154] transition-colors disabled:opacity-60"
                >
                  {updatingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>

          {/* Active Sessions */}
          <div className="border-b border-gray-200 pb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Monitor size={18} className="text-[#2D8A68]" />
              Active Sessions
            </h2>
            {loadingSessions ? (
              <p className="text-sm text-gray-500">Loading active sessions...</p>
            ) : sessions.length === 0 ? (
              <p className="text-sm text-gray-500">No session metadata available.</p>
            ) : (
              <div className="space-y-2.5">
                {sessions.map((session) => (
                  <div
                    key={session.$id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-lg bg-gray-50 border border-gray-100"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-gray-900">
                          {session.clientName || 'Web Browser'}
                          {session.osName ? ` on ${session.osName}` : ''}
                        </span>
                        {session.current && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EDF7F2] text-[#2D8A68]">
                            Current Device
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {session.countryName || session.ip || 'Active session'} &middot; Signed in{' '}
                        {formatDate(session.$createdAt, {}, 'recently')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(session)}
                      disabled={revokingId === session.$id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors shrink-0 disabled:opacity-60"
                    >
                      <Trash2 size={13} />
                      {revokingId === session.$id ? 'Revoking...' : 'Revoke'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Security Notice & Session Controls */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield size={20} className="text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-amber-900">Appwrite Session Management</h3>
                <p className="text-xs sm:text-sm text-amber-800 mt-1 leading-relaxed">
                  You can revoke all active Appwrite sessions across every browser and device at any time.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-red-700 border border-red-300 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium shrink-0"
            >
              <LogOut size={16} />
              Sign Out All Devices
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Sign Out All Devices"
        message="This will revoke every active Appwrite session across all browsers and devices immediately. You will need to sign in again to access your account."
        confirmLabel="Yes, Sign Out All"
        loading={signingOut}
        onConfirm={handleForceLogout}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default Profile;
