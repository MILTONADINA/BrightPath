/**
 * Reserve exact capacity for the current offer (FR-005). The programme and
 * period select the published capacity version; they grant nothing. A replay
 * returns the original reservation; 409 CAPACITY_EXHAUSTED is shown truthfully.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  reserveAdmissionsCapacity,
  type AdmissionsApplicationReadModel,
  type ReserveCapacityBody,
} from '@/lib/api/admissions-api';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ReserveCapacityForm({
  app, organizationId, onSaved,
}: {
  app: AdmissionsApplicationReadModel;
  organizationId: string;
  onSaved: () => void;
}) {
  const offer = app.current_offer;
  const [programmeId, setProgrammeId] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<ReserveCapacityBody, 'intent_id' | 'organization_id'>) =>
      reserveAdmissionsCapacity(offer?.id ?? '', { ...body, intent_id: intentId, organization_id: organizationId }),
    [offer?.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);

  if (!offer || offer.offer_state !== 'ISSUED') {
    return <Typography sx={{ mb: 3 }}>Capacity can be reserved only for a current issued offer.</Typography>;
  }
  if (app.capacity_reservation?.state === 'RESERVED' && app.capacity_reservation.offer_id === offer.id) {
    return <Typography sx={{ mb: 3 }}>A place is already reserved for this offer.</Typography>;
  }

  const valid = UUID.test(programmeId.trim()) && UUID.test(periodId.trim());
  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    const saved = await intent.submit({ programme_id: programmeId.trim(), period_id: periodId.trim() });
    if (saved) onSaved();
  };

  return (
    <Box component="section" aria-labelledby="admissions-reserve-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-reserve-heading" variant="h6" component="h3" gutterBottom>
        Reserve a place for offer version {offer.offer_version}
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 480 }}>
        <TextField
          label="Programme ID"
          value={programmeId}
          required
          error={touched && !UUID.test(programmeId.trim())}
          helperText="The programme's identifier from the school's published capacity."
          onChange={(e) => setProgrammeId(e.target.value)}
        />
        <TextField
          label="Admission period ID"
          value={periodId}
          required
          error={touched && !UUID.test(periodId.trim())}
          helperText="The admission period's identifier from the school's published capacity."
          onChange={(e) => setPeriodId(e.target.value)}
        />
        <Box>
          <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy} sx={admissionsTargetSx}>
            {intent.busy ? 'Saving…' : 'Reserve place'}
          </Button>
        </Box>
      </Stack>
      <MutationOutcome
        status={intent.status}
        error={intent.error}
        successText={intent.result ? `Place reserved (${intent.result.state}).` : 'Place reserved.'}
        onRetry={() => void intent.retry().then((r) => r && onSaved())}
        onDiscard={intent.discard}
      />
    </Box>
  );
}
