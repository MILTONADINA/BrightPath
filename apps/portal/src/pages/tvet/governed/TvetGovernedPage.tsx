import { Alert, Box, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { PlacementRecordTab } from './PlacementRecordTab';

export default function TvetGovernedPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  const admitted = (id: string) => projection.status === 'ready' && projection.admitted.has(`tvet.placement_record_request.${id}`);
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Placement records</Typography>
      {!organizationId ? <Alert severity="info">Select a school to continue.</Alert> :
        !profile || !admitted('list') ? <Alert severity="info">Placement records are not available.</Alert> :
          // The list id is published only to the school's named approver (feature 41 FR-009f).
          <PlacementRecordTab key={`${profile.id}:${organizationId}`} organizationId={organizationId}
            mayDraft={admitted('create')} mayReview={admitted('list')} />}
    </Box>
  );
}
