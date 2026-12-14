import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Mail, Loader2 } from 'lucide-react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';

function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const { user, refreshUser, sendVerificationEmail } = useAuth();
  const toast = useToast();

  const userId = searchParams.get('userId') || '';
  const secret = searchParams.get('secret') || '';

  const [status, setStatus] = useState(userId && secret ? 'verifying' : 'idle'); // 'idle' | 'verifying' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!userId || !secret) return;

    let cancelled = false;
    const verify = async () => {
      setStatus('verifying');
      const result = await authService.completeEmailVerification(userId, secret);
      if (cancelled) return;

      if (result.error) {
        setStatus('error');
        setErrorMessage(result.error);
      } else {
        setStatus('success');
        await refreshUser();
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [userId, secret, refreshUser]);

  const handleResend = async () => {
    setResending(true);
    try {
      const result = await sendVerificationEmail();
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Verification email sent! Please check your inbox.');
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 shadow-xs p-6 sm:p-8 text-center">
        {status === 'verifying' && (
          <>
            <div className="w-14 h-14 bg-[#EDF7F2] rounded-full flex items-center justify-center mx-auto mb-4">
              <Loader2 size={28} className="text-[#2D8A68] animate-spin" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-3">Verifying Your Email</h1>
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              Confirming your email address with Appwrite...
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-14 h-14 bg-[#EDF7F2] rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={28} className="text-[#2D8A68]" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-3">Email Verified</h1>
            <p className="text-sm sm:text-base text-gray-600 mb-6 leading-relaxed">
              Your HireHive email address has been verified successfully.
            </p>
            <Link
              to={user ? '/profile' : '/login'}
              className="inline-flex items-center justify-center px-6 py-2.5 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors"
            >
              {user ? 'Go to Account & Security' : 'Go to Sign In'}
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle size={28} className="text-red-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-3">Verification Failed</h1>
            <p className="text-sm sm:text-base text-gray-600 mb-6 leading-relaxed">
              {errorMessage || 'The verification link is invalid or has expired.'}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {user && !user.email_verified && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors disabled:opacity-60"
                >
                  <Mail size={16} />
                  {resending ? 'Sending...' : 'Resend Link'}
                </button>
              )}
              <Link
                to="/login"
                className="inline-flex items-center justify-center px-5 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition-colors"
              >
                Go to Sign In
              </Link>
            </div>
          </>
        )}

        {status === 'idle' && (
          <>
            <div className="w-14 h-14 bg-[#EDF7F2] rounded-full flex items-center justify-center mx-auto mb-4">
              {user?.email_verified ? (
                <CheckCircle2 size={28} className="text-[#2D8A68]" />
              ) : (
                <Mail size={28} className="text-[#2D8A68]" />
              )}
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-3">Email Verification</h1>
            <p className="text-sm sm:text-base text-gray-600 mb-6 leading-relaxed">
              {user?.email_verified
                ? 'Your HireHive email address is verified.'
                : 'Click the verification link sent to your email address, or request a new verification email below.'}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {user && !user.email_verified && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors disabled:opacity-60"
                >
                  <Mail size={16} />
                  {resending ? 'Sending...' : 'Send Verification Email'}
                </button>
              )}
              <Link
                to={user ? '/profile' : '/login'}
                className="inline-flex items-center justify-center px-6 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition-colors"
              >
                {user ? 'Back to Account' : 'Go to Sign In'}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default VerifyEmail;
