/** US-58.3: report a fault with risk triage; the asset goes out of service. */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_UUID_PATTERN,
  reportFault,
  type FaultResult,
  type FaultRisk,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';

const RISKS: FaultRisk[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export function MaintenanceFaultForm({
  organizationId,
  onReported,
}: {
  organizationId: string;
  onReported: (result: FaultResult) => void;
}) {
  const [assetId, setAssetId] = useState('');
  const [risk, setRisk] = useState<FaultRisk>('MEDIUM');
  const [description, setDescription] = useState('');
  const { intentId, renew } = useStableIntent(JSON.stringify([assetId, risk, description]));

  const mutation = useMutation({
    mutationFn: () =>
      reportFault({ organizationId, intent_id: intentId, assetId: assetId.trim(), risk, description: description.trim() }),
    onSuccess: (result) => {
      renew();
      onReported(result);
    },
  });

  const assetValid = AFTERCARE_UUID_PATTERN.test(assetId.trim());
  const valid = assetValid && description.trim().length > 0 && description.length <= 2000;

  return (
    <Box
      component="form"
      aria-labelledby="asj-fault-title"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) mutation.mutate();
      }}
      sx={{ display: 'grid', gap: 2 }}
    >
      <Typography id="asj-fault-title" variant="h6" component="h3">
        Report a fault
      </Typography>
      <TextField
        label="Asset id"
        value={assetId}
        onChange={(e) => setAssetId(e.target.value)}
        error={assetId.length > 0 && !assetValid}
        helperText={assetId.length > 0 && !assetValid ? 'Enter the asset id from the register.' : ' '}
        required
      />
      <TextField select label="Risk" value={risk} onChange={(e) => setRisk(e.target.value as FaultRisk)} required>
        {RISKS.map((r) => (
          <MenuItem key={r} value={r}>
            {r}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Fault description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        multiline
        minRows={2}
        inputProps={{ maxLength: 2000 }}
        required
      />
      <Typography variant="body2" color="text.secondary">
        Reporting a fault places the asset out of service until an independent inspector accepts the
        repair.
      </Typography>
      <MutationOutcome error={mutation.error} />
      <Box>
        <Button type="submit" variant="contained" disabled={!valid || mutation.isPending} sx={{ minHeight: 44 }}>
          {mutation.isPending ? 'Reporting…' : 'Report fault'}
        </Button>
      </Box>
    </Box>
  );
}
