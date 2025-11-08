import { supabase } from '../supabaseClient';
import { hashPassword, verifyPassword } from '../utils/passwordUtils';

export const authService = {
  // Register new user with custom authentication
  async register(userData) {
    try {
      console.log('🚀 Starting custom registration for:', userData.email);
      
      const { email, password, fullName, userType } = userData;

      // Check if Supabase is configured
      if (!supabase) {
        throw new Error('Database client not configured');
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return { error: 'Please enter a valid email address' };
      }

      // Check if user already exists
      const { data: existingUser, error: checkError } = await supabase
        .from('Users')
        .select('id, email')
        .eq('email', email)
        .single();

      if (existingUser) {
        return { error: 'User with this email already exists' };
      }

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('Error checking existing user:', checkError);
        return { error: 'Error checking user existence' };
      }

      // Hash password
      const hashedPassword = await hashPassword(password);
      
      // Auto-verify email for all users (no email verification)
      const email_verified = true;

      console.log('📦 Inserting user into database...');
      
      // Insert user with auto-verified email - using exact column names from your schema
      const { data, error } = await supabase
        .from('Users')
        .insert([
          {
            email: email,
            password_hash: hashedPassword,
            full_name: fullName,
            role: userType,
            email_verified: email_verified,
            is_logged_in: false,
            updated_at: new Date().toISOString()
          }
        ])
        .select()
        .single();

      if (error) {
        console.error('❌ Database insert error:', error);
        
        // More specific error handling
        if (error.message.includes('column') || error.message.includes('null value')) {
          console.error('Schema mismatch error:', error);
          return { error: 'Database configuration error. Please check if all required columns exist.' };
        }
        
        return { error: error.message };
      }

      console.log('✅ User created successfully:', data.id);

      return { 
        data, 
        message: 'Registration successful! You can now login.' 
      };

    } catch (error) {
      console.error('💥 Registration exception:', error);
      return { error: 'Registration failed: ' + error.message };
    }
  },

  // Login user with custom authentication
  async login(email, password, deviceInfo = '') {
    try {
      console.log('🔐 Attempting login for:', email);
      
      if (!supabase) {
        throw new Error('Database client not configured');
      }

      // Get user by email with password hash
      const { data: user, error } = await supabase
        .from('Users')
        .select('*')
        .eq('email', email)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          console.log('❌ No user found with email:', email);
          return { error: 'Invalid email or password' };
        }
        console.error('❌ Database error during login:', error);
        return { error: 'Error during login' };
      }

      if (!user) {
        return { error: 'Invalid email or password' };
      }

      console.log('👤 User found:', user.id);

      // Check if password_hash exists and has data
      if (!user.password_hash || user.password_hash === 'temp_hash') {
        return { error: 'Account setup incomplete. Please reset your password.' };
      }

      // Check if user is already logged in on another device
      if (user.is_logged_in) {
        return { error: 'User is already logged in on another device. Please logout first.' };
      }

      // Verify password
      const isPasswordValid = await verifyPassword(password, user.password_hash);
      if (!isPasswordValid) {
        console.log('❌ Invalid password for user:', user.id);
        return { error: 'Invalid email or password' };
      }

      console.log('✅ Password verified');

      // Generate session token
      const sessionToken = this.generateSessionToken();
      const sessionExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Update user with session info and login status
      const { error: updateError } = await supabase
        .from('Users')
        .update({ 
          last_login: new Date().toISOString(),
          session_token: sessionToken,
          session_expires_at: sessionExpires.toISOString(),
          is_logged_in: true,
          last_device_info: deviceInfo,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('❌ Session update error:', updateError);
        return { error: 'Login failed: ' + updateError.message };
      }

      console.log('✅ Login successful for user:', user.id);
      
      // Return user data without password hash
      const { password_hash, ...userWithoutPassword } = user;
      
      return { 
        data: {
          ...userWithoutPassword,
          session_token: sessionToken
        } 
      };

    } catch (error) {
      console.error('💥 Login exception:', error);
      return { error: 'Login failed: ' + error.message };
    }
  },

  // Logout user
  async logout(sessionToken) {
    try {
      if (!supabase) {
        throw new Error('Database client not configured');
      }

      // Find user by session token and logout
      const { data: user, error: findError } = await supabase
        .from('Users')
        .select('id')
        .eq('session_token', sessionToken)
        .single();

      if (findError) {
        console.error('❌ User not found for logout:', findError);
        return { error: 'Invalid session' };
      }

      // Clear session data and set logged out
      const { error: updateError } = await supabase
        .from('Users')
        .update({ 
          session_token: null,
          session_expires_at: null,
          is_logged_in: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('❌ Logout update error:', updateError);
        return { error: 'Logout failed: ' + updateError.message };
      }

      console.log('✅ Logout successful for user:', user.id);
      return { success: true };

    } catch (error) {
      console.error('💥 Logout exception:', error);
      return { error: 'Logout failed: ' + error.message };
    }
  },

  // Validate session token
  async validateSession(sessionToken) {
    try {
      if (!supabase) {
        throw new Error('Database client not configured');
      }

      const { data: user, error } = await supabase
        .from('Users')
        .select('*')
        .eq('session_token', sessionToken)
        .single();

      if (error || !user) {
        return { valid: false, error: 'Invalid session' };
      }

      // Check if session is expired
      if (new Date(user.session_expires_at) < new Date()) {
        // Auto-logout expired session
        await this.logout(sessionToken);
        return { valid: false, error: 'Session expired' };
      }

      // Return user data without password hash
      const { password_hash, ...userWithoutPassword } = user;
      return { valid: true, user: userWithoutPassword };

    } catch (error) {
      console.error('💥 Session validation error:', error);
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

  // Generate random session token
  generateSessionToken() {
    return 'session_' + Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15) +
           Date.now().toString(36);
  },

  // Force logout user (admin function or for device management)
  async forceLogout(userId) {
    try {
      const { error } = await supabase
        .from('Users')
        .update({ 
          session_token: null,
          session_expires_at: null,
          is_logged_in: false,
          updated_at: new Date().toISOString()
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

  // Reset password (for existing users who have temp passwords)
  async resetPassword(email, newPassword) {
    try {
      const { data: user, error: findError } = await supabase
        .from('Users')
        .select('id')
        .eq('email', email)
        .single();

      if (findError || !user) {
        return { error: 'User not found' };
      }

      const hashedPassword = await hashPassword(newPassword);

      const { error: updateError } = await supabase
        .from('Users')
        .update({ 
          password_hash: hashedPassword,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) {
        return { error: updateError.message };
      }

      return { success: true, message: 'Password reset successfully' };
    } catch (error) {
      return { error: error.message };
    }
  }
};