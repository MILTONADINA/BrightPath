import type { ReactNode } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';

export interface LeaveScreenContext {
  /** Person and acting school: a query or intent never crosses either. */
  scope: string;
  may: (id: string) => boolean;
}

/** Shared frame: an acting school and one of the screen's capabilities. */
export function LeaveScreen({
  title,
  needs,
  children,
}: {
  title: string;
  needs: readonly string[];
  children: (context: LeaveScreenContext) => ReactNode;
}) {
  const { profile, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  const may = (id: string) => projection.status === 'ready' && projection.admitted.has(id);
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {!organizationId ? (
        <Alert severity="info">Select a school to continue.</Alert>
      ) : !profile || !needs.some(may) ? (
        <Alert severity="info">This is not available to you.</Alert>
      ) : (
        <div key={`${profile.id}:${organizationId}`}>
          {children({ scope: `${profile.id}:${organizationId}`, may })}
        </div>
      )}
    </Box>
  );
}
