/**
 * Feature 96 FR-018: offered on a finished onboarding batch to a person the live
 * projection admits to both the enrolment batch and enrolment itself. The
 * backend authorizes every call.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { PlaceLearnersForm } from './PlaceLearnersForm';

const targetSx = { minBlockSize: 48 } as const;

export function PlaceLearnersSection({
  organizationId,
  onboardingBatchId,
  online,
  onOpen,
}: {
  organizationId: string;
  onboardingBatchId: string;
  online: boolean;
  /** When given, the caller shows the form itself (the batch list, below its table). */
  onOpen?: () => void;
}) {
  const projection = useCapabilityProjection();
  const [open, setOpen] = useState(false);
  const allowed =
    projectionAdmits(projection, 'BP-ENROLMENT-BATCH-001') &&
    projectionAdmits(projection, 'BP-ENROLMENT-CREATE-001');
  if (!allowed) return null;
  if (!open || onOpen) {
    return (
      <Box>
        <Button variant="contained" onClick={onOpen ?? (() => setOpen(true))} disabled={!online} sx={targetSx}>
          Place learners
        </Button>
      </Box>
    );
  }
  return (
    <PlaceLearnersForm organizationId={organizationId} onboardingBatchId={onboardingBatchId} online={online} />
  );
}
