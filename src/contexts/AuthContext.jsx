import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './useAuth';
import { authService } from '../services/authService';
import { checkUserProfileExists } from '../utils/profileCheck';

const getDeviceInfo = () => ({
  userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  platform: typeof navigator !== 'undefined' ? navigator.platform : '',
  language: typeof navigator !== 'undefined' ? navigator.language : '',
  timestamp: new Date().toISOString(),
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasProfile, setHasProfile] = useState(false);
  const [profileId, setProfileId] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const refreshProfileStatus = useCallback(async (targetUser) => {
    const activeUser = targetUser ?? null;
    if (!activeUser) {
      setHasProfile(false);
      setProfileId(null);
      setProfileLoading(false);
      return { exists: false, profileId: null };
    }

    setProfileLoading(true);
    try {
      const result = await checkUserProfileExists(activeUser);
      setHasProfile(result.exists);
      setProfileId(result.profileId);
      return result;
    } catch (error) {
      console.error('Error refreshing profile status:', error);
      setHasProfile(false);
      setProfileId(null);
      return { exists: false, profileId: null };
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        const sessionToken = localStorage.getItem('session_token');
        if (!sessionToken) {
          if (isMounted) {
            setUser(null);
            setHasProfile(false);
            setProfileId(null);
          }
          return;
        }

        const currentUser = await authService.getCurrentUser(sessionToken);
        if (!isMounted) return;

        if (currentUser) {
          setUser(currentUser);
          await refreshProfileStatus(currentUser);
        } else {
          localStorage.removeItem('session_token');
          setUser(null);
          setHasProfile(false);
          setProfileId(null);
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (isMounted) {
          setUser(null);
          setHasProfile(false);
          setProfileId(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initAuth();
    return () => {
      isMounted = false;
    };
  }, [refreshProfileStatus]);

  const register = useCallback(async (userData) => {
    try {
      return await authService.register(userData);
    } catch (error) {
      console.error('Registration error:', error);
      return { error: error.message || 'Registration failed.' };
    }
  }, []);

  const login = useCallback(
    async (email, password) => {
      try {
        const deviceInfo = JSON.stringify(getDeviceInfo());
        const result = await authService.login(email, password, deviceInfo);

        if (result.error) {
          return { error: result.error };
        }

        localStorage.setItem('session_token', result.data.session_token);
        setUser(result.data);
        const profileResult = await refreshProfileStatus(result.data);

        return {
          success: true,
          user: result.data,
          hasProfile: profileResult.exists,
        };
      } catch (error) {
        console.error('Login error:', error);
        return { error: error.message || 'Login failed.' };
      }
    },
    [refreshProfileStatus]
  );

  const logout = useCallback(async () => {
    try {
      const sessionToken = localStorage.getItem('session_token');
      if (sessionToken) {
        await authService.logout(sessionToken);
      }
      return { success: true };
    } catch (error) {
      console.error('Logout error:', error);
      return { error: error.message };
    } finally {
      localStorage.removeItem('session_token');
      setUser(null);
      setHasProfile(false);
      setProfileId(null);
    }
  }, []);

  const forceLogout = useCallback(async (userId) => {
    try {
      const result = await authService.forceLogout(userId);
      if (result.success) {
        localStorage.removeItem('session_token');
        setUser(null);
        setHasProfile(false);
        setProfileId(null);
      }
      return result;
    } catch (error) {
      return { error: error.message };
    }
  }, []);

  const checkLoginStatus = useCallback(async () => {
    if (!user) return { isLoggedIn: false };

    try {
      const sessionToken = localStorage.getItem('session_token');
      const sessionResult = await authService.validateSession(sessionToken);

      if (!sessionResult.valid) {
        localStorage.removeItem('session_token');
        setUser(null);
        setHasProfile(false);
        setProfileId(null);
        return { isLoggedIn: false, error: sessionResult.error };
      }

      return { isLoggedIn: true, user: sessionResult.user };
    } catch (error) {
      return { isLoggedIn: false, error: error.message };
    }
  }, [user]);

  const refreshCurrentUserProfile = useCallback(
    () => refreshProfileStatus(user),
    [refreshProfileStatus, user]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      hasProfile,
      profileId,
      profileLoading,
      refreshProfileStatus: refreshCurrentUserProfile,
      register,
      login,
      logout,
      forceLogout,
      checkLoginStatus,
      isAuthenticated: !!user,
    }),
    [
      user,
      loading,
      hasProfile,
      profileId,
      profileLoading,
      refreshCurrentUserProfile,
      register,
      login,
      logout,
      forceLogout,
      checkLoginStatus,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
