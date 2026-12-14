import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import LoadingSpinner from './LoadingSpinner';

/**
 * Enforces authentication, optional role-based access control (RBAC),
 * and optional profile-completion gating.
 */
function ProtectedRoute({ children, allowedRoles = null, requireProfile = true }) {
  const { user, loading, hasProfile, profileLoading } = useAuth();
  const location = useLocation();

  if (loading || (user && requireProfile && profileLoading)) {
    return <LoadingSpinner fullScreen message="Verifying your session..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallbackRoute =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'employer'
          ? '/employer-profile'
          : '/dashboard';
    return <Navigate to={fallbackRoute} replace />;
  }

  if (requireProfile && !hasProfile) {
    if (user.role === 'jobseeker' && location.pathname !== '/custom-profile') {
      return <Navigate to="/custom-profile" replace />;
    }
    if (user.role === 'employer' && location.pathname !== '/custom-profile-employee') {
      return <Navigate to="/custom-profile-employee" replace />;
    }
  }

  return children;
}

export default ProtectedRoute;

