import React, { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Get device info for single device login tracking
  const getDeviceInfo = () => {
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      timestamp: new Date().toISOString()
    };
  };

  useEffect(() => {
    console.log('🔄 AuthProvider initializing with custom authentication...');
    
    const initAuth = async () => {
      try {
        // Get session token from localStorage
        const sessionToken = localStorage.getItem('session_token');
        
        if (sessionToken) {
          console.log('🔍 Found session token, validating...');
          const currentUser = await authService.getCurrentUser(sessionToken);
          
          if (currentUser) {
            console.log('👤 Valid session found:', currentUser.email);
            setUser(currentUser);
          } else {
            console.log('❌ Invalid session, clearing...');
            localStorage.removeItem('session_token');
            setUser(null);
          }
        } else {
          console.log('👤 No session token found');
          setUser(null);
        }
      } catch (error) {
        console.error('❌ Auth initialization error:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  // Register function
  const register = async (userData) => {
    console.log('📝 AuthContext.register called:', userData);
    setLoading(true);
    try {
      const result = await authService.register(userData);
      console.log('📨 AuthContext.register result:', result);
      return result;
    } catch (error) {
      console.error('❌ AuthContext.register error:', error);
      return { error: error.message };
    } finally {
      setLoading(false);
    }
  };

  // Login function
  const login = async (email, password) => {
    console.log('🔐 AuthContext.login called:', { email });
    setLoading(true);
    try {
      const deviceInfo = JSON.stringify(getDeviceInfo());
      const result = await authService.login(email, password, deviceInfo);
      console.log('📨 AuthContext.login result:', result);
      
      if (result.error) {
        return { error: result.error };
      }

      // Store session token and set user
      localStorage.setItem('session_token', result.data.session_token);
      setUser(result.data);
      
      return { success: true, user: result.data };
    } catch (error) {
      console.error('❌ AuthContext.login error:', error);
      return { error: error.message };
    } finally {
      setLoading(false);
    }
  };

  // Logout function
  const logout = async () => {
    setLoading(true);
    try {
      const sessionToken = localStorage.getItem('session_token');
      if (sessionToken) {
        await authService.logout(sessionToken);
      }
      
      // Clear local storage and state
      localStorage.removeItem('session_token');
      setUser(null);
      
      return { success: true };
    } catch (error) {
      console.error('❌ AuthContext.logout error:', error);
      return { error: error.message };
    } finally {
      setLoading(false);
    }
  };

  // Force logout from all devices (for user settings)
  const forceLogout = async (userId) => {
    try {
      const result = await authService.forceLogout(userId);
      if (result.success) {
        localStorage.removeItem('session_token');
        setUser(null);
      }
      return result;
    } catch (error) {
      return { error: error.message };
    }
  };

  // Check if user is logged in on another device
  const checkLoginStatus = async () => {
    if (!user) return { isLoggedIn: false };
    
    try {
      const sessionToken = localStorage.getItem('session_token');
      const sessionResult = await authService.validateSession(sessionToken);
      
      if (!sessionResult.valid) {
        // Session is invalid, logout locally
        localStorage.removeItem('session_token');
        setUser(null);
        return { isLoggedIn: false, error: sessionResult.error };
      }
      
      return { isLoggedIn: true, user: sessionResult.user };
    } catch (error) {
      return { isLoggedIn: false, error: error.message };
    }
  };

  const value = {
    user,
    loading,
    register,
    login,
    logout,
    forceLogout,
    checkLoginStatus,
    isAuthenticated: !!user
  };

  console.log('✅ AuthContext value with custom auth:', { 
    user: user?.email, 
    isAuthenticated: !!user,
    loading 
  });

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};