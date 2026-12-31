/** Feature 91 FR-023: the assessor of an attempt sees the approved adjustment, never a reason. */
import { useQuery } from '@tanstack/react-query';
import { Box, Chip, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { listAssignedAdjustments } from '@/lib/api/tvet-accommodations';
import { ReadFailure } from './read-failure';

export function AssignedAdjustments({
  organizationId,
  attemptId,
}: {
  organizationId: string;
  attemptId: string;
}) {
  const assigned = useQuery({
    queryKey: ['tvet-accommodations', 'assigned', organizationId, attemptId],
    queryFn: () => listAssignedAdjustments(organizationId, attemptId),
    retry: false,
  });
  if (assigned.isError)
    return <ReadFailure error={assigned.error} onRetry={() => void assigned.refetch()} />;
  if (!assigned.data) return null;
  return (
    <Box>
      <Typography variant="subtitle2">Approved adjustments for this attempt</Typography>
      {assigned.data.data.length === 0 && <Typography>None approved.</Typography>}
      {assigned.data.data.map((a) => (
        <Chip key={a.id} icon={<CheckCircleIcon />} label={a.accommodation_key} sx={{ mr: 1 }} />
      ))}
    </Box>
  );
}
