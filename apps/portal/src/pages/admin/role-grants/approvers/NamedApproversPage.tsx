/** Feature 30 FR-040: the school administrator's Named approvers screen. */
import { Alert, Button, Skeleton } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { grantAdmission } from '../grant-access';
import { useGrantSchool } from '../grant-school';
import { NamedApproversWorkspace } from './NamedApproversWorkspace';

export default function NamedApproversPage() {
  const { profile } = useAuth();
  const projection = useCapabilityProjection();
  const access = grantAdmission(projection);
  const admitted = access.issue || access.revoke;
  const { school, loading, failed, retry } = useGrantSchool(admitted);
  if (projection.status === 'loading' || loading) return <Skeleton aria-label="Loading access" />;
  if (failed) {
    return (
      <Alert
        severity="error"
        action={
          <Button sx={{ minHeight: 48 }} onClick={retry}>
            Retry
          </Button>
        }
      >
        Could not load. Try again.
      </Alert>
    );
  }
  if (!admitted || !school) {
    return (
      <Alert severity="warning">
        Naming approvers is not available for this account or school.
      </Alert>
    );
  }
  // Context changes unmount all in-memory staff, nominations and retry details.
  return (
    <NamedApproversWorkspace
      key={`${profile?.id}:${profile?.tenant_id}:${school}`}
      school={school}
      access={access}
    />
  );
}
