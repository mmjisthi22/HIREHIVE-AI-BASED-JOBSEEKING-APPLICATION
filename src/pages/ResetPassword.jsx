import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { authService } from '../services/authService';
import { useToast } from '../contexts/useToast';
import { validatePassword } from '../utils/passwordUtils';
import Logo from '../assets/logo.svg';

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const userId = searchParams.get('userId') || '';
  const secret = searchParams.get('secret') || '';
  const hasParams = Boolean(userId && secret);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const check = validatePassword(password);
    if (!check.valid) {
      setError(check.message);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await authService.completePasswordRecovery(userId, secret, password);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCompleted(true);
      toast.success('Your password has been reset. You can now sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md mb-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 bg-white px-3.5 py-2 rounded-lg border border-gray-200 hover:border-gray-400 transition-colors"
        >
          <ArrowLeft size={16} />
          Back to Sign In
        </Link>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-lg p-6 sm:p-8">
        <div className="flex justify-center mb-5">
          <img src={Logo} alt="HireHive" className="h-9 w-auto" />
        </div>

        {completed ? (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 bg-[#EDF7F2] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} className="text-[#2D8A68]" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Password Updated</h1>
            <p className="text-sm text-gray-600">
              Your HireHive password has been updated successfully. Sign in with your new password.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="w-full h-11 bg-[#2D8A68] text-white font-semibold text-sm rounded-lg hover:bg-[#237154] transition-colors"
            >
              Continue to Sign In
            </button>
          </div>
        ) : !hasParams ? (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle size={28} className="text-red-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Invalid Reset Link</h1>
            <p className="text-sm text-gray-600">
              This password reset link is missing required verification tokens or has expired.
              Please request a fresh link from the Sign In page.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center w-full h-11 bg-[#2D8A68] text-white font-semibold text-sm rounded-lg hover:bg-[#237154] transition-colors"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-gray-900 mb-1.5">Set New Password</h1>
              <p className="text-sm text-gray-600">
                Choose a strong password for your HireHive account.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg text-sm flex items-start gap-2.5 bg-red-50 text-red-800 border border-red-200"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="newPassword" className="block text-gray-700 text-sm font-medium mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full h-11 pl-10 pr-11 border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:border-[#2D8A68] focus:ring-2 focus:ring-[#2D8A68]/15"
                    placeholder="At least 8 characters"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 p-1"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1.5">
                  Use at least 8 characters including a letter and a number.
                </p>
              </div>

              <div>
                <label
                  htmlFor="confirmNewPassword"
                  className="block text-gray-700 text-sm font-medium mb-1.5"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="confirmNewPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full h-11 pl-10 pr-4 border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:border-[#2D8A68] focus:ring-2 focus:ring-[#2D8A68]/15"
                    placeholder="Re-enter your new password"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 bg-[#2D8A68] text-white font-semibold text-sm rounded-lg hover:bg-[#237154] transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting && (
                  <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                )}
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default ResetPassword;

