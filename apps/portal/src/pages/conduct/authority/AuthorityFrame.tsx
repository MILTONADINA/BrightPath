/** Page frame shared by the two conduct authority screens: gate, states, paging. */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { classifyConductError } from '../conduct-error';
import { COPY } from './authority-copy';

export function AuthorityFrame({
  title,
  duty,
  children,
}: {
  title: string;
  duty: string;
  children: (schoolId: string) => ReactNode;
}) {
  const { getCurrentOrganizationId } = useAuth();
  const allowed = projectionAdmits(useCapabilityProjection(), duty);
  const schoolId = getCurrentOrganizationId();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 2 }}>
      <Typography component="h1" variant="h5">
        {title}
      </Typography>
      {!allowed && (
        <Alert severity="error" role="alert">
          {COPY.denied}
        </Alert>
      )}
      {allowed && !schoolId && <Alert severity="info">{COPY.noSchool}</Alert>}
      {allowed && schoolId ? children(schoolId) : null}
    </Box>
  );
}

export function AuthorityReadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (classifyConductError(error).kind === 'disabled') {
    return (
      <Alert severity="info" role="alert">
        {COPY.release}
      </Alert>
    );
  }
  return (
    <Alert
      severity="warning"
      role="alert"
      action={
        <Button color="inherit" onClick={onRetry} sx={{ minBlockSize: 48 }}>
          {COPY.retry}
        </Button>
      }
    >
      {COPY.loadFailed}
    </Alert>
  );
}
