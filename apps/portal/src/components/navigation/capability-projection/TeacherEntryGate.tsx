/**
 * P1-56: what a hidden teacher entry shows when its address is opened. The
 * screen is never mounted, so none of its handlers runs. Route registration
 * wraps each teacher route in this. Presentation only.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { currentBuildMode, isNonReleaseBuildMode } from '@/routes/release-profile-routes';
import { declaredEntryInRelease, teacherOnlyMenu } from './teacherEntries';

export function TeacherEntryGate({ href, children }: { href: string; children: ReactNode }) {
  const { roles, isLoading } = useAuth();
  // Until the roles are known a shared entry cannot be judged: mount nothing.
  if (isLoading && !isNonReleaseBuildMode(currentBuildMode())) return <LoadingSpinner />;
  if (declaredEntryInRelease(href, { teacherOnly: teacherOnlyMenu(roles) })) return <>{children}</>;
  return (
    <Box component="section" aria-labelledby="teacher-entry-unavailable" sx={{ maxWidth: 560, mx: 'auto', p: 3 }}>
      <Typography id="teacher-entry-unavailable" component="h1" variant="h5" sx={{ mb: 2 }}>
        Not available
      </Typography>
      <Alert severity="info" role="status">
        This screen is not available in this release. Nothing was loaded or changed.
      </Alert>
    </Box>
  );
}
