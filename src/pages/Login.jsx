import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Info,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { validatePassword } from '../utils/passwordUtils';
import Background from '../assets/background.svg';
import Logo from '../assets/logo.svg';

const AUTH_PATHS = new Set(['/login', '/register', '/sign-in', '/sign-up']);

function Login({ initialMode = 'login' }) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const toast = useToast();

  const resolvedRegisterMode =
    initialMode === 'register' || searchParams.get('mode') === 'register';
  const initialRole = searchParams.get('role') === 'employer' ? 'employer' : 'jobseeker';

  const [mode, setMode] = useState(resolvedRegisterMode ? 'register' : 'login'); // 'login' | 'register' | 'forgot'
  const [userType, setUserType] = useState(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
  });
  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const isLogin = mode === 'login';
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';

  // Sync mode when switching between /login, /sign-in, /register, /sign-up routes
  useEffect(() => {
    const shouldRegister =
      initialMode === 'register' || searchParams.get('mode') === 'register';
    setMode(shouldRegister ? 'register' : 'login');
    setMessage({ type: '', text: '' });
  }, [initialMode, searchParams]);

  // Redirect if already authenticated
  useEffect(() => {
    if (!auth.loading && auth.user) {
      const from = location.state?.from?.pathname;
      if (from && !AUTH_PATHS.has(from)) {
        navigate(from, { replace: true });
        return;
      }
      if (auth.user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (auth.user.role === 'employer') {
        navigate(auth.hasProfile ? '/analytics' : '/custom-profile-employee', {
          replace: true,
        });
      } else {
        navigate(auth.hasProfile ? '/dashboard' : '/custom-profile', {
          replace: true,
        });
      }
    }
  }, [auth.loading, auth.user, auth.hasProfile, location.state, navigate]);

  const handleInputChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (message.text) setMessage({ type: '', text: '' });
  };

  const handleToggleMode = () => {
    const nextMode = isLogin ? 'register' : 'login';
    setMode(nextMode);
    setMessage({ type: '', text: '' });
    navigate(nextMode === 'login' ? '/login' : '/register', { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const emailTrimmed = formData.email.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(emailTrimmed)) {
        setMessage({ type: 'error', text: 'Please enter a valid email address.' });
        return;
      }

      if (isForgot) {
        const result = await auth.requestPasswordRecovery(emailTrimmed);
        if (result.error) {
          setMessage({ type: 'error', text: result.error });
          return;
        }
        setMessage({
          type: 'success',
          text: 'Password reset instructions have been sent to your email. Check your inbox and spam folder.',
        });
        toast.success('Password reset email sent!');
        return;
      }

      if (isLogin) {
        const result = await auth.login(emailTrimmed, formData.password);

        if (result.error) {
          setMessage({ type: 'error', text: result.error });
          return;
        }

        toast.success('Welcome back to HireHive!');
        const from = location.state?.from?.pathname;
        if (from && !AUTH_PATHS.has(from)) {
          navigate(from, { replace: true });
        } else if (result.user?.role === 'admin') {
          navigate('/admin', { replace: true });
        } else if (result.user?.role === 'employer') {
          navigate(result.hasProfile ? '/analytics' : '/custom-profile-employee', {
            replace: true,
          });
        } else {
          navigate(result.hasProfile ? '/dashboard' : '/custom-profile', {
            replace: true,
          });
        }
      } else {
        if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
          setMessage({
            type: 'error',
            text: 'Please enter your full name (at least 2 characters).',
          });
          return;
        }

        const passwordCheck = validatePassword(formData.password);
        if (!passwordCheck.valid) {
          setMessage({ type: 'error', text: passwordCheck.message });
          return;
        }

        if (formData.password !== formData.confirmPassword) {
          setMessage({ type: 'error', text: 'Passwords do not match.' });
          return;
        }

        const result = await auth.register({
          email: emailTrimmed,
          password: formData.password,
          fullName: formData.fullName.trim(),
          userType,
        });

        if (result.error) {
          setMessage({ type: 'error', text: result.error });
          return;
        }

        toast.success('Account created! Let’s set up your profile.');
        if (result.user?.role === 'employer') {
          navigate('/custom-profile-employee', { replace: true });
        } else {
          navigate('/custom-profile', { replace: true });
        }
      }
    } catch (error) {
      console.error('Auth form submission error:', error);
      setMessage({
        type: 'error',
        text: error.message || 'An unexpected error occurred. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative w-full min-h-[calc(100vh-4rem)] bg-[#F8F9FA] flex flex-col items-center justify-center px-4 py-8 sm:py-12 overflow-hidden">
      {/* Subtle Background Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none w-full h-full bg-cover bg-center bg-no-repeat absolute inset-0 opacity-60"
        style={{ backgroundImage: `url(${Background})` }}
      />

      {/* Top Back Action */}
      <div className="relative z-10 w-full max-w-md mb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 bg-white px-3.5 py-2 rounded-lg border border-gray-200 hover:border-gray-400 transition-colors shadow-2xs"
        >
          <ArrowLeft size={16} />
          Back to Home
        </Link>
      </div>

      {/* Form Card */}
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-lg p-6 sm:p-8">
        {/* Logo */}
        <div className="flex justify-center mb-5">
          <img src={Logo} alt="HireHive" className="h-9 w-auto" />
        </div>

        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1.5">
            {isForgot ? 'Reset Password' : isLogin ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p className="text-sm sm:text-base text-gray-600">
            {isForgot
              ? 'Enter your email and we will send you a password recovery link.'
              : isLogin
                ? 'Sign in to access your HireHive workspace'
                : 'Join HireHive today'}
          </p>
        </div>

        {/* Appwrite Auth Info */}
        {isLogin && (
          <div className="mb-5 p-3 rounded-lg bg-[#EDF7F2] border border-[#BCE0D0] flex items-start gap-2.5 text-xs text-[#2D8A68]">
            <Info size={16} className="shrink-0 mt-0.5" />
            <span>Secured with Appwrite session authentication. Sign in with your HireHive account.</span>
          </div>
        )}

        {/* Inline Feedback Message */}
        {message.text && (
          <div
            role="alert"
            className={`mb-5 p-3.5 rounded-lg text-sm flex items-start gap-2.5 border ${
              message.type === 'error'
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-green-50 text-green-800 border-green-200'
            }`}
          >
            {message.type === 'error' ? (
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
            ) : (
              <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-green-600" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* User Type Selection (Register) */}
        {isRegister && (
          <div className="mb-5">
            <div className="text-sm text-gray-900 font-medium mb-2.5">I am registering as a:</div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setUserType('jobseeker')}
                className={`h-11 px-3 rounded-lg border-2 flex items-center justify-center gap-2 text-sm font-medium transition-colors ${
                  userType === 'jobseeker'
                    ? 'border-[#2D8A68] bg-[#EDF7F2] text-[#2D8A68]'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                }`}
              >
                <User size={16} />
                Job Seeker
              </button>
              <button
                type="button"
                onClick={() => setUserType('employer')}
                className={`h-11 px-3 rounded-lg border-2 flex items-center justify-center gap-2 text-sm font-medium transition-colors ${
                  userType === 'employer'
                    ? 'border-[#2D8A68] bg-[#EDF7F2] text-[#2D8A68]'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                }`}
              >
                <Building2 size={16} />
                Employer
              </button>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="fullName" className="block text-gray-700 text-sm font-medium mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  id="fullName"
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  autoComplete="name"
                  className="w-full h-11 pl-10 pr-4 border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:border-[#2D8A68] focus:ring-2 focus:ring-[#2D8A68]/15 transition-colors"
                  placeholder="Enter your full name"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-gray-700 text-sm font-medium mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                autoComplete="email"
                className="w-full h-11 pl-10 pr-4 border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:border-[#2D8A68] focus:ring-2 focus:ring-[#2D8A68]/15 transition-colors"
                placeholder="you@example.com"
                required
              />
            </div>
          </div>

          {!isForgot && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-gray-700 text-sm font-medium">
                  Password
                </label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setMessage({ type: '', text: '' });
                    }}
                    className="text-xs font-medium text-[#2D8A68] hover:text-[#237154] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  className="w-full h-11 pl-10 pr-11 border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:border-[#2D8A68] focus:ring-2 focus:ring-[#2D8A68]/15 transition-colors"
                  placeholder="Enter your password"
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
              {isRegister && (
                <p className="text-xs text-gray-500 mt-1.5">
                  Use at least 8 characters including a letter and a number.
                </p>
              )}
            </div>
          )}

          {isRegister && (
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-gray-700 text-sm font-medium mb-1.5"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  autoComplete="new-password"
                  className="w-full h-11 pl-10 pr-4 border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:border-[#2D8A68] focus:ring-2 focus:ring-[#2D8A68]/15 transition-colors"
                  placeholder="Re-enter your password"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 bg-[#2D8A68] text-white font-semibold text-sm rounded-lg hover:bg-[#237154] transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
          >
            {submitting && (
              <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            )}
            {isForgot && !submitting && <KeyRound size={16} />}
            {submitting
              ? 'Please wait...'
              : isForgot
                ? 'Send Reset Link'
                : isLogin
                  ? 'Sign In'
                  : 'Create Account'}
          </button>

          <div className="text-center pt-2">
            {isForgot ? (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setMessage({ type: '', text: '' });
                }}
                className="text-sm text-[#2D8A68] hover:text-[#237154] font-semibold underline-offset-2 hover:underline"
              >
                Back to Sign In
              </button>
            ) : (
              <p className="text-gray-600 text-sm">
                {isLogin ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={handleToggleMode}
                  className="text-[#2D8A68] hover:text-[#237154] font-semibold underline-offset-2 hover:underline"
                >
                  {isLogin ? 'Sign Up' : 'Sign In'}
                </button>
              </p>
            )}
          </div>
        </form>
      </div>

      <p className="relative z-10 text-center mt-6 text-gray-500 text-xs max-w-md px-2">
        By continuing, you agree to use HireHive responsibly for genuine recruitment and job-seeking
        purposes.
      </p>
    </div>
  );
}

export default Login;
