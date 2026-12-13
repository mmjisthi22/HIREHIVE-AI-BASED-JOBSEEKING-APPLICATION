import { supabase, supabaseConfigError } from '../supabaseClient';
import { hashPassword, verifyPassword, validatePassword } from '../utils/passwordUtils';

const VALID_ROLES = new Set(['jobseeker', 'employer']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const stripSensitiveUserFields = (user) => {
  if (!user) return null;
  const sanitized = { ...user };
  delete sanitized.password_hash;
  return sanitized;
};

export const authService = {
  // Register new user with custom authentication
  async register(userData) {
    try {
      if (!supabase) {
        return { error: supabaseConfigError || 'Database client is not configured.' };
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

      if (!VALID_ROLES.has(userType)) {
        return { error: 'Please select a valid account type (Job Seeker or Employer).' };
      }

      const passwordCheck = validatePassword(password);
      if (!passwordCheck.valid) {
        return { error: passwordCheck.message };
      }

      // Check if user already exists (case-insensitive)
      const { data: existingUser, error: checkError } = await supabase
        .from('Users')
        .select('id, email')
        .ilike('email', email)
        .maybeSingle();

      if (checkError) {
        console.error('Error checking existing user:', checkError);
        return { error: 'Unable to verify account availability. Please check your connection and try again.' };
      }

      if (existingUser) {
        return { error: 'An account with this email address already exists.' };
      }

      const hashedPassword = await hashPassword(password);

      const { data, error } = await supabase
        .from('Users')
        .insert([
          {
            email,
            password_hash: hashedPassword,
            full_name: fullName,
            role: userType,
            email_verified: true,
            is_logged_in: false,
            updated_at: new Date().toISOString(),
          },
        ])
        .select('id, email, full_name, role, email_verified, is_logged_in, created_at, updated_at')
        .single();

      if (error) {
        console.error('Database insert error during registration:', error);
        if (error.message?.includes('column') || error.message?.includes('null value')) {
          return { error: 'Database schema mismatch. Please verify the Users table configuration.' };
        }
        return { error: error.message || 'Registration failed. Please try again.' };
      }

      return {
        data,
        message: 'Registration successful! You can now sign in.',
      };
    } catch (error) {
      console.error('Registration exception:', error);
      return { error: 'Registration failed. Please check your internet connection and try again.' };
    }
  },

  // Login user with custom authentication
  async login(emailInput, password, deviceInfo = '') {
    try {
      if (!supabase) {
        return { error: supabaseConfigError || 'Database client is not configured.' };
      }

      const email = (emailInput || '').trim().toLowerCase();
      if (!EMAIL_REGEX.test(email) || !password) {
        return { error: 'Please enter a valid email and password.' };
      }

      // Case-insensitive lookup preserves existing accounts regardless of original email casing
      const { data: user, error } = await supabase
        .from('Users')
        .select('*')
        .ilike('email', email)
        .maybeSingle();

      if (error) {
        console.error('Database error during login:', error);
        return { error: 'Unable to connect to the authentication server. Please try again.' };
      }

      if (!user) {
        return { error: 'Invalid email or password.' };
      }

      if (!user.password_hash || user.password_hash === 'temp_hash') {
        return { error: 'Account setup is incomplete. Please contact support.' };
      }

      // Verify password first before revealing session state
      const isPasswordValid = await verifyPassword(password, user.password_hash);
      if (!isPasswordValid) {
        return { error: 'Invalid email or password.' };
      }

      // Enforce single-device policy, but auto-clear expired sessions so users are never permanently locked out
      const sessionStillValid =
        user.is_logged_in &&
        user.session_expires_at &&
        new Date(user.session_expires_at) > new Date();

      if (sessionStillValid) {
        return {
          error: 'This account is currently active on another device. Please log out there first.',
        };
      }

      const sessionToken = this.generateSessionToken();
      const sessionExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
      const nowIso = new Date().toISOString();

      const { error: updateError } = await supabase
        .from('Users')
        .update({
          last_login: nowIso,
          session_token: sessionToken,
          session_expires_at: sessionExpires.toISOString(),
          is_logged_in: true,
          last_device_info: deviceInfo,
          updated_at: nowIso,
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('Session update error:', updateError);
        return { error: 'Unable to start your session. Please try again.' };
      }

      const sanitizedUser = stripSensitiveUserFields(user);

      return {
        data: {
          ...sanitizedUser,
          last_login: nowIso,
          is_logged_in: true,
          session_token: sessionToken,
          session_expires_at: sessionExpires.toISOString(),
        },
      };
    } catch (error) {
      console.error('Login exception:', error);
      return { error: 'Sign in failed. Please check your connection and try again.' };
    }
  },

  // Logout user
  async logout(sessionToken) {
    try {
      if (!supabase || !sessionToken) {
        return { success: true };
      }

      const { data: user, error: findError } = await supabase
        .from('Users')
        .select('id')
        .eq('session_token', sessionToken)
        .maybeSingle();

      if (findError || !user) {
        return { success: true };
      }

      const { error: updateError } = await supabase
        .from('Users')
        .update({
          session_token: null,
          session_expires_at: null,
          is_logged_in: false,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('Logout update error:', updateError);
        return { error: 'Logout failed: ' + updateError.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Logout exception:', error);
      return { error: 'Logout failed: ' + error.message };
    }
  },

  // Validate session token
  async validateSession(sessionToken) {
    try {
      if (!supabase || !sessionToken) {
        return { valid: false, error: 'Invalid session' };
      }

      const { data: user, error } = await supabase
        .from('Users')
        .select('*')
        .eq('session_token', sessionToken)
        .maybeSingle();

      if (error || !user || !user.is_logged_in) {
        return { valid: false, error: 'Invalid session' };
      }

      if (!user.session_expires_at || new Date(user.session_expires_at) < new Date()) {
        await this.logout(sessionToken);
        return { valid: false, error: 'Session expired' };
      }

      return { valid: true, user: stripSensitiveUserFields(user) };
    } catch (error) {
      console.error('Session validation error:', error);
      return { valid: false, error: 'Session validation failed' };
    }
  },

  // Get current user by session token
  async getCurrentUser(sessionToken) {
    try {
      const sessionResult = await this.validateSession(sessionToken);
      if (!sessionResult.valid) {
        return null;
      }
      return sessionResult.user;
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  },

  // Generate cryptographically secure session token
  generateSessionToken() {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `hh_${hex}`;
    }
    return `hh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  },

  // Force logout user across devices (authenticated user settings)
  async forceLogout(userId) {
    try {
      if (!supabase || !userId) {
        return { error: 'Unable to sign out session.' };
      }

      const { error } = await supabase
        .from('Users')
        .update({
          session_token: null,
          session_expires_at: null,
          is_logged_in: false,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        return { error: error.message };
      }

      return { success: true };
    } catch (error) {
      return { error: error.message };
    }
  },
};
