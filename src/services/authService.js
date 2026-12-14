import {
  account,
  ID,
  isAppwriteConfigured,
  appwriteConfigError,
} from '../lib/appwrite';
import { validatePassword } from '../utils/passwordUtils';

const VALID_REGISTER_ROLES = new Set(['jobseeker', 'employer']);
const VALID_ROLES = new Set(['jobseeker', 'employer', 'admin']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeAppwriteUser = (appwriteUser) => {
  if (!appwriteUser) return null;
  const labels = Array.isArray(appwriteUser.labels) ? appwriteUser.labels : [];
  const role = labels.includes('admin')
    ? 'admin'
    : VALID_ROLES.has(appwriteUser.prefs?.role)
      ? appwriteUser.prefs.role
      : 'jobseeker';

  return {
    id: appwriteUser.$id,
    email: appwriteUser.email,
    full_name: appwriteUser.name || '',
    role,
    labels,
    email_verified: Boolean(appwriteUser.emailVerification),
    is_logged_in: true,
    created_at: appwriteUser.$createdAt,
    updated_at: appwriteUser.$updatedAt,
    last_login: appwriteUser.accessedAt || appwriteUser.$updatedAt,
    prefs: appwriteUser.prefs || {},
  };
};

const formatAuthError = (error, fallbackMessage) => {
  if (!error) return fallbackMessage;
  if (error.code === 409) {
    return 'An account with this email address already exists.';
  }
  if (error.code === 401) {
    return error.type === 'user_invalid_credentials'
      ? 'Invalid email or password.'
      : error.message || 'Invalid email or password.';
  }
  if (error.code === 429) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return error.message || fallbackMessage;
};

const getOriginUrl = (pathname) => {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return `http://localhost:5173${pathname}`;
  }
  return `${window.location.origin}${pathname}`;
};

export const authService = {
  // Register new user with Appwrite Account + store role in account preferences
  async register(userData) {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }

      const email = (userData?.email || '').trim().toLowerCase();
      const password = userData?.password || '';
      const fullName = (userData?.fullName || '').trim();
      const userType = (userData?.userType || '').trim().toLowerCase();

      if (!fullName || fullName.length < 2) {
        return { error: 'Please enter your full name (at least 2 characters).' };
      }

      if (!EMAIL_REGEX.test(email)) {
        return { error: 'Please enter a valid email address.' };
      }

      if (!VALID_REGISTER_ROLES.has(userType)) {
        return { error: 'Please select a valid account type (Job Seeker or Employer).' };
      }

      const passwordCheck = validatePassword(password);
      if (!passwordCheck.valid) {
        return { error: passwordCheck.message };
      }

      // Create Appwrite user
      await account.create({
        userId: ID.unique(),
        email,
        password,
        name: fullName,
      });

      // Clear any stale local Appwrite session before creating a fresh one
      try {
        await account.deleteSession({ sessionId: 'current' });
      } catch {
        // Expected when no session exists
      }

      // Sign in immediately so we can persist their role preference securely
      await account.createEmailPasswordSession({ email, password });
      const updatedUser = await account.updatePrefs({
        prefs: { role: userType },
      });

      // Best-effort verification email (non-blocking if SMTP/platform URL is not configured yet)
      try {
        await account.createEmailVerification({
          url: getOriginUrl('/verify-email'),
        });
      } catch {
        // Non-blocking — user can also trigger verification from Account & Security
      }

      return {
        data: normalizeAppwriteUser(updatedUser),
        message: 'Account created and signed in!',
      };
    } catch (error) {
      console.error('Appwrite registration error:', error);
      return {
        error: formatAuthError(
          error,
          'Registration failed. Please check your connection and try again.'
        ),
      };
    }
  },

  // Login user with Appwrite email/password session
  async login(emailInput, password) {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }

      const email = (emailInput || '').trim().toLowerCase();
      if (!EMAIL_REGEX.test(email) || !password) {
        return { error: 'Please enter a valid email and password.' };
      }

      // Clear any stale local Appwrite session before creating a fresh one
      try {
        await account.deleteSession({ sessionId: 'current' });
      } catch {
        // No existing session — expected
      }

      await account.createEmailPasswordSession({ email, password });
      const currentUser = await account.get();

      return {
        data: normalizeAppwriteUser(currentUser),
      };
    } catch (error) {
      console.error('Appwrite login error:', error);
      return {
        error: formatAuthError(error, 'Sign in failed. Please check your credentials.'),
      };
    }
  },

  // Logout current Appwrite session
  async logout() {
    try {
      if (!isAppwriteConfigured) return { success: true };
      await account.deleteSession({ sessionId: 'current' });
      return { success: true };
    } catch (error) {
      if (error?.code === 401) {
        return { success: true };
      }
      console.error('Appwrite logout error:', error);
      return { error: error.message || 'Logout failed.' };
    }
  },

  // Get currently authenticated Appwrite user
  async getCurrentUser() {
    try {
      if (!isAppwriteConfigured) return null;
      const appwriteUser = await account.get();
      return normalizeAppwriteUser(appwriteUser);
    } catch (error) {
      if (error?.code !== 401) {
        console.error('Appwrite session check error:', error);
      }
      return null;
    }
  },

  // Send Appwrite email verification link
  async sendVerificationEmail() {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }
      await account.createEmailVerification({
        url: getOriginUrl('/verify-email'),
      });
      return { success: true };
    } catch (error) {
      console.error('Appwrite email verification error:', error);
      return {
        error: formatAuthError(error, 'Unable to send verification email right now.'),
      };
    }
  },

  // Complete Appwrite email verification using userId and secret from redirect URL
  async completeEmailVerification(userId, secret) {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }
      if (!userId || !secret) {
        return { error: 'Invalid or incomplete verification link.' };
      }
      await account.updateEmailVerification({ userId, secret });
      return { success: true };
    } catch (error) {
      console.error('Appwrite updateEmailVerification error:', error);
      return {
        error: formatAuthError(
          error,
          'Verification link is invalid or has expired. Please request a new one.'
        ),
      };
    }
  },

  // Send Appwrite password recovery email
  async requestPasswordRecovery(emailInput) {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }
      const email = (emailInput || '').trim().toLowerCase();
      if (!EMAIL_REGEX.test(email)) {
        return { error: 'Please enter a valid email address.' };
      }

      await account.createRecovery({
        email,
        url: getOriginUrl('/reset-password'),
      });
      return { success: true };
    } catch (error) {
      console.error('Appwrite password recovery error:', error);
      return {
        error: formatAuthError(error, 'Unable to send password reset email.'),
      };
    }
  },

  // Complete password recovery using userId, secret, and new password
  async completePasswordRecovery(userId, secret, newPassword) {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }
      if (!userId || !secret) {
        return { error: 'Invalid or incomplete password reset link.' };
      }
      const passwordCheck = validatePassword(newPassword);
      if (!passwordCheck.valid) {
        return { error: passwordCheck.message };
      }

      await account.updateRecovery({
        userId,
        secret,
        password: newPassword,
      });
      return { success: true };
    } catch (error) {
      console.error('Appwrite updateRecovery error:', error);
      return {
        error: formatAuthError(
          error,
          'Password reset link is invalid or has expired. Please request a new one.'
        ),
      };
    }
  },

  // Change password for currently authenticated user
  async updatePassword(oldPassword, newPassword) {
    try {
      if (!isAppwriteConfigured) {
        return { error: appwriteConfigError || 'Appwrite is not configured.' };
      }
      if (!oldPassword) {
        return { error: 'Please enter your current password.' };
      }
      const passwordCheck = validatePassword(newPassword);
      if (!passwordCheck.valid) {
        return { error: passwordCheck.message };
      }

      await account.updatePassword({
        password: newPassword,
        oldPassword,
      });
      return { success: true };
    } catch (error) {
      console.error('Appwrite updatePassword error:', error);
      return {
        error: formatAuthError(error, 'Unable to update password. Please verify your current password.'),
      };
    }
  },

  // Sign out all sessions across all devices
  async forceLogout() {
    try {
      if (!isAppwriteConfigured) return { error: 'Appwrite is not configured.' };
      await account.deleteSessions();
      return { success: true };
    } catch (error) {
      console.error('Appwrite deleteSessions error:', error);
      return { error: error.message || 'Unable to sign out all devices.' };
    }
  },

  // List active sessions for the current user
  async listSessions() {
    try {
      if (!isAppwriteConfigured) return [];
      const res = await account.listSessions();
      return res.sessions || [];
    } catch {
      return [];
    }
  },

  // Revoke a specific session by ID
  async revokeSession(sessionId) {
    try {
      if (!isAppwriteConfigured) return { error: 'Appwrite is not configured.' };
      await account.deleteSession({ sessionId });
      return { success: true };
    } catch (error) {
      console.error('Appwrite revokeSession error:', error);
      return { error: error.message || 'Unable to revoke session.' };
    }
  },
};
