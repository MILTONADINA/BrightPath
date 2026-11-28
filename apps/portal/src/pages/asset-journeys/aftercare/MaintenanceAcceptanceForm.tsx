/**
 * US-58.3: independent acceptance by an inspector who is not the performer.
 * A FAILED inspection or an unconfirmed (timed-out) submission never returns
 * the asset to service; only a recorded acceptance does.
 */
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_UUID_PATTERN,
  recordAcceptance,
  type AcceptanceRecord,
  type WorkOrderRecord,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';

export function MaintenanceAcceptanceForm({
  organizationId,
  currentUserId,
  order,
  onAccepted,
}: {
  organizationId: string;
  currentUserId: string | null;
  order: WorkOrderRecord | null;
  onAccepted: (acceptance: AcceptanceRecord) => void;
}) {
  const [workOrderId, setWorkOrderId] = useState(order?.id ?? '');
  const [safetyInspectionRef, setRef] = useState('');
  const [inspectionOutcome, setOutcome] = useState<'PASSED' | 'FAILED'>('PASSED');
  const [condition, setCondition] = useState('');
  const [baseCustodyVersion, setVersion] = useState('');
  useEffect(() => {
    if (order?.id) setWorkOrderId(order.id);
  }, [order?.id]);

  const inputs = { workOrderId, safetyInspectionRef, inspectionOutcome, condition, baseCustodyVersion };
  const { intentId, renew } = useStableIntent(JSON.stringify(inputs));
  const mutation = useMutation({
    mutationFn: () =>
      recordAcceptance(workOrderId.trim(), {
        organizationId,
        intent_id: intentId,
        safetyInspectionRef: safetyInspectionRef.trim(),
        inspectionOutcome,
        condition: condition.trim(),
        baseCustodyVersion: Number(baseCustodyVersion), // justified: integer custody version for optimistic concurrency
      }),
    onSuccess: (acceptance) => {
      renew();
      onAccepted(acceptance);
    },
  });

  // Presentation hint only: the server enforces performer != inspector.
  const isPerformer =
    !!currentUserId && !!order && order.id === workOrderId.trim() && order.performer_id === currentUserId;
  const versionValid = /^[1-9]\d{0,9}$/.test(baseCustodyVersion);
  const valid =
    !isPerformer &&
    AFTERCARE_UUID_PATTERN.test(workOrderId.trim()) &&
    safetyInspectionRef.trim().length > 0 &&
    condition.trim().length > 0 &&
    condition.length <= 50 &&
    versionValid;

  return (
    <Box
      component="form"
      aria-labelledby="asj-acceptance-title"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) mutation.mutate();
      }}
      sx={{ display: 'grid', gap: 2 }}
    >
      <Typography id="asj-acceptance-title" variant="h6" component="h3">
        Inspector acceptance
      </Typography>
      {isPerformer ? (
        <Alert severity="warning" role="alert">
          You performed this work, so you cannot accept it. An independent inspector must record the
          acceptance.
        </Alert>
      ) : null}
      <TextField label="Work order id" value={workOrderId} onChange={(e) => setWorkOrderId(e.target.value)} required />
      <TextField
        label="Safety inspection reference"
        value={safetyInspectionRef}
        onChange={(e) => setRef(e.target.value)}
        inputProps={{ maxLength: 200 }}
        required
      />
      <TextField
        select
        label="Inspection outcome"
        value={inspectionOutcome}
        onChange={(e) => setOutcome(e.target.value as 'PASSED' | 'FAILED')}
        helperText={
          inspectionOutcome === 'FAILED' ? 'A failed inspection keeps the asset out of service.' : ' '
        }
        required
      >
        <MenuItem value="PASSED">Passed</MenuItem>
        <MenuItem value="FAILED">Failed</MenuItem>
      </TextField>
      <TextField
        label="Condition after repair"
        value={condition}
        onChange={(e) => setCondition(e.target.value)}
        inputProps={{ maxLength: 50 }}
        required
      />
      <TextField
        label="Current custody version"
        value={baseCustodyVersion}
        onChange={(e) => setVersion(e.target.value.trim())}
        error={baseCustodyVersion.length > 0 && !versionValid}
        helperText="From the asset register. A changed custody is refused, not overwritten."
        inputProps={{ inputMode: 'numeric' }}
        required
      />
      <MutationOutcome error={mutation.error} />
      <Box>
        <Button type="submit" variant="contained" disabled={!valid || mutation.isPending} sx={{ minHeight: 44 }}>
          {mutation.isPending ? 'Recording…' : 'Record acceptance'}
        </Button>
      </Box>
    </Box>
  );
}
