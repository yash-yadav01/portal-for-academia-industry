import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { normalizeRole, getDashboardPath } from '../constants';
import LoadingSpinner from './LoadingSpinner';

export default function RoleProtectedRoute({ allowedRoles = [], children }) {
  const { userRole, loading, isAuthenticated, needsRoleSelection } = useAuth();

  if (loading) {
    return <LoadingSpinner text="Verifying role permissions..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (needsRoleSelection) {
    return <Navigate to="/login" replace />;
  }

  const normalizedUserRole = normalizeRole(userRole);
  if (!normalizedUserRole) {
    return <Navigate to="/login" replace />;
  }

  const normalizedAllowed = allowedRoles.map(normalizeRole).filter(Boolean);
  if (!normalizedAllowed.includes(normalizedUserRole)) {
    return <Navigate to={getDashboardPath(normalizedUserRole)} replace />;
  }

  return children;
}
