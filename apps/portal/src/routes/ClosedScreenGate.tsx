import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { useAuth } from '@/contexts/AuthContext';
import { closedPathNeedsSession } from './release-profile-routes';

/**
 * The catch-all of the portal router. The release filter removes a closed
 * screen before any guard can run, so the signed-out redirect is decided here:
 * sign-in comes before the not-found page for a screen that needs a session.
 * It opens nothing; a signed-in person gets the not-found page.
 */
export function ClosedScreenGate({ sessionPaths, notFound }: {
  sessionPaths: readonly string[];
  notFound: React.ReactNode;
}) {
  const location = useLocation();
  const { user, isLoading } = useAuth();

  if (!closedPathNeedsSession(location.pathname, sessionPaths)) return <>{notFound}</>;
  if (isLoading) return <LoadingSpinner fullScreen />;
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />;
  return <>{notFound}</>;
}
