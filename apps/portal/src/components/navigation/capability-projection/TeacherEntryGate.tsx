/**
 * P1-56 / Feature 41 FR-010: what a gated route shows. In a release build the
 * screen is mounted only when a ready, fresh capability projection admits every
 * operation that opens it, whatever the caller's role label; until then nothing
 * mounts, so none of the screen's calls is made. Route registration wraps each
 * gated route in this. Presentation only: it authorizes nothing, and the server
 * authorizes every call the mounted screen makes.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { currentBuildMode, isNonReleaseBuildMode } from '@/routes/release-profile-routes';
import { isProjectionStale, purgeProjection } from './capabilityProjectionStore';
import { entryAdmitted } from './teacherEntries';
import { useCapabilityProjection } from './useCapabilityProjection';

export function TeacherEntryGate({ href, children }: { href: string; children: ReactNode }) {
  const release = !isNonReleaseBuildMode(currentBuildMode());
  const { isLoading, profile, refreshUserData } = useAuth();
  const projection = useCapabilityProjection(release);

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
