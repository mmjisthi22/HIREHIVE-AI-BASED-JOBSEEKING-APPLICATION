import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './useAuth';
import { authService } from '../services/authService';
import { checkUserProfileExists } from '../utils/profileCheck';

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

  const refreshUser = useCallback(async () => {
    const currentUser = await authService.getCurrentUser();
    if (currentUser) {
      setUser(currentUser);
      await refreshProfileStatus(currentUser);
      return currentUser;
    }
    setUser(null);
    setHasProfile(false);
    setProfileId(null);
    return null;
  }, [refreshProfileStatus]);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        const currentUser = await authService.getCurrentUser();
        if (!isMounted) return;

        if (currentUser) {
          setUser(currentUser);
          await refreshProfileStatus(currentUser);
        } else {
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

  const register = useCallback(
    async (userData) => {
      try {
        const result = await authService.register(userData);
        if (result.error) {
          return { error: result.error };
        }

        if (result.data) {
          setUser(result.data);
          const profileResult = await refreshProfileStatus(result.data);
          return {
            success: true,
            user: result.data,
            hasProfile: profileResult.exists,
            message: result.message,
          };
        }

        return result;
      } catch (error) {
        console.error('Registration error:', error);
        return { error: error.message || 'Registration failed.' };
      }
    },
    [refreshProfileStatus]
  );

  const login = useCallback(
    async (email, password) => {
      try {
        const result = await authService.login(email, password);

        if (result.error) {
          return { error: result.error };
        }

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
      await authService.logout();
      return { success: true };
    } catch (error) {
      console.error('Logout error:', error);
      return { error: error.message };
    } finally {
      setUser(null);
      setHasProfile(false);
      setProfileId(null);
    }
  }, []);

  const forceLogout = useCallback(async () => {
    try {
      const result = await authService.forceLogout();
      if (result.success) {
        setUser(null);
        setHasProfile(false);
        setProfileId(null);
      }
      return result;
    } catch (error) {
      return { error: error.message };
    }
  }, []);

  const sendVerificationEmail = useCallback(() => authService.sendVerificationEmail(), []);

  const requestPasswordRecovery = useCallback(
    (email) => authService.requestPasswordRecovery(email),
    []
  );

  const updatePassword = useCallback(
    (oldPassword, newPassword) => authService.updatePassword(oldPassword, newPassword),
    []
  );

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
      refreshUser,
      refreshProfileStatus: refreshCurrentUserProfile,
      register,
      login,
      logout,
      forceLogout,
      sendVerificationEmail,
      requestPasswordRecovery,
      updatePassword,
      isAuthenticated: !!user,
    }),
    [
      user,
      loading,
      hasProfile,
      profileId,
      profileLoading,
      refreshUser,
      refreshCurrentUserProfile,
      register,
      login,
      logout,
      forceLogout,
      sendVerificationEmail,
      requestPasswordRecovery,
      updatePassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
