/**
 * P1-56 / Feature 41 FR-010: what a gated route shows. In a release build the
 * screen is mounted only when a ready, fresh capability projection admits every
 * operation that opens it, whatever the caller's role label; until then nothing
 * mounts, so none of the screen's calls is made. Route registration wraps each
 * gated route in this. Presentation only: it authorizes nothing, and the server
 * authorizes every call the mounted screen makes. A refusal is recorded once per
 * visit (the route guards no longer record one at a gated address).
 */
import { useEffect, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { logUnauthorizedAccess } from '@/lib/auth/securityAuditLogger';
import { prodConsole } from '@/lib/production-logger';
import { currentBuildMode, isNonReleaseBuildMode } from '@/routes/release-profile-routes';
import { isProjectionStale, purgeProjection } from './capabilityProjectionStore';
import { entryAdmitted } from './teacherEntries';
import { useCapabilityProjection } from './useCapabilityProjection';

interface TeacherEntryGateProps {
  /** The declared screen whose opening operations are judged. */
  href: string;
  /** The route pattern being visited, for the record of a refusal; never a concrete record id. */
  address?: string;
  children: ReactNode;
}

export function TeacherEntryGate({ href, address = href, children }: TeacherEntryGateProps) {
  const release = !isNonReleaseBuildMode(currentBuildMode());
  const { isLoading, profile, user, refreshUserData } = useAuth();
  const projection = useCapabilityProjection(release);
  // Only a ready, fresh projection that does not admit is a refusal; unknown is not.
  const refused = release && !isLoading && projection.status === 'ready' &&
    !isProjectionStale(projection, Date.now()) && !entryAdmitted(href, projection.admitted);
  const refusedUserId = refused ? user?.id : undefined;

  useEffect(() => {
    if (!refusedUserId) return;
    Promise.resolve(logUnauthorizedAccess(refusedUserId, address, 'route_access')).catch((error: unknown) => {
      prodConsole.error('[TeacherEntryGate] Failed to log unauthorized access:', error);
    });
  }, [refusedUserId, address]);

  if (!release) return <>{children}</>;
  if (isLoading || projection.status === 'loading') return <LoadingSpinner />;

  // Unknown is not "not in this release": say the read failed and offer it again.
  if (projection.status === 'unavailable' || isProjectionStale(projection, Date.now())) {
    const retry = () => {
      purgeProjection();
      // With no signed-in context there is no read to repeat: load the context.
      if (!profile) void refreshUserData();
    };
    return (
      <Box sx={{ maxWidth: 560, mx: 'auto', p: 3 }}>
        <Alert severity="error" role="alert" sx={{ mb: 2 }}>Could not load. Try again.</Alert>
        <Button variant="contained" onClick={retry} sx={{ minHeight: 48, minWidth: 96 }}>Retry</Button>
      </Box>
    );
  }

  if (entryAdmitted(href, projection.admitted)) return <>{children}</>;
  return (
    <Box component="section" aria-labelledby="teacher-entry-unavailable" sx={{ maxWidth: 560, mx: 'auto', p: 3 }}>
      <Typography id="teacher-entry-unavailable" component="h1" variant="h5" sx={{ mb: 2 }}>
        Not available
      </Typography>
      <Alert severity="info" role="status">
        This is not available in your school&apos;s release. Nothing was loaded or changed.
      </Alert>
    </Box>
  );
}
