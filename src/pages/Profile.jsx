import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, LogOut, User, Building2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatDate } from '../utils/sanitize';

function Profile() {
  const { user, forceLogout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleForceLogout = async () => {
    if (!user) return;
    setSigningOut(true);
    try {
      const result = await forceLogout(user.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Session ended. You can now sign in from any device.');
        navigate('/login', { replace: true });
      }
    } finally {
      setSigningOut(false);
      setConfirmOpen(false);
    }
  };

  if (!user) {
    return null;
  }

  const profileRoute = user.role === 'employer' ? '/employer-profile' : '/jobseeker-profile';
  const profileLabel = user.role === 'employer' ? 'View Company Profile' : 'View Job Seeker Profile';

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Account &amp; Security</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Manage your account credentials and active session details.
            </p>
          </div>
          <Link
            to={profileRoute}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg font-semibold text-sm hover:bg-gray-900 hover:text-white transition-colors"
          >
            {user.role === 'employer' ? <Building2 size={16} /> : <User size={16} />}
            {profileLabel}
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-6 space-y-6">
          {/* Account Information */}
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
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Email Verification</div>
                <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
                  <CheckCircle2 size={15} />
                  {user.email_verified ? 'Verified' : 'Pending'}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                <div className="text-xs font-medium text-gray-500">Session Status</div>
                <div className="mt-1">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      user.is_logged_in
                        ? 'bg-green-100 text-green-800'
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

          {/* Security Notice & Session Controls */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield size={20} className="text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-amber-900">Single-Device Protection</h3>
                <p className="text-xs sm:text-sm text-amber-800 mt-1 leading-relaxed">
                  Only one active session is permitted per account at a time. Sign out here before
                  logging in from another device.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-red-700 border border-red-300 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium shrink-0"
            >
              <LogOut size={16} />
              End Session
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="End Active Session"
        message="This will clear your current session token and sign you out immediately. You will need to sign in again to access your account."
        confirmLabel="Yes, Sign Out"
        loading={signingOut}
        onConfirm={handleForceLogout}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default Profile;
