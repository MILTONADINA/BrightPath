import { Alert, Box, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { PlacementRecordTab } from './PlacementRecordTab';

export default function TvetGovernedPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  const ready = projection.status === 'ready';
  // The list id is published to the named approver and to a draft holder.
  const mayOpen = ready && projection.admitted.has('tvet.placement_record_request.list');
  const mayDraft = ready && projection.admitted.has('placement.record.draft');
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Placement records</Typography>
      {!organizationId ? <Alert severity="info">Select a school to continue.</Alert> :
        !profile || !mayOpen ? <Alert severity="info">Placement records are not available.</Alert> :
          // Whether the caller may publish is the list's own answer.
          <PlacementRecordTab key={`${profile.id}:${organizationId}`} organizationId={organizationId} mayDraft={mayDraft} />}
    </Box>
  );
}
