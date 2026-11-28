/** US-58.4 step 1: disposal candidate with valuation, data and safety review. */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_UUID_PATTERN,
  DISPOSAL_METHODS,
  requestDisposal,
  type DisposalMethod,
  type DisposalRecord,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';
import { DISPOSAL_METHOD_LABEL } from './disposal-context';

export function DisposalReviewStep({
  organizationId,
  onRequested,
}: {
  organizationId: string;
  onRequested: (record: DisposalRecord) => void;
}) {
  const [assetId, setAssetId] = useState('');
  const [method, setMethod] = useState<DisposalMethod>('TRANSFER');
  const [reason, setReason] = useState('');
  const [review, setReview] = useState({ valuation: false, data: false, safety: false });
  const [baseCustodyVersion, setVersion] = useState('');
  const { intentId, renew } = useStableIntent(
    JSON.stringify([assetId, method, reason, review, baseCustodyVersion]),
  );
  const mutation = useMutation({
    mutationFn: () =>
      requestDisposal({
        organizationId,
        intent_id: intentId,
        assetId: assetId.trim(),
        method,
        reason: reason.trim(),
        review,
        baseCustodyVersion: Number(baseCustodyVersion), // justified: integer custody version for optimistic concurrency
      }),
    onSuccess: (record) => {
      renew();
      onRequested(record);
    },
  });

  const reviewed = review.valuation && review.data && review.safety;
  const versionValid = /^[1-9]\d{0,9}$/.test(baseCustodyVersion);
  // The server answers REVIEW_MISSING if a review is not current; the form
  // still lets the user submit so the refusal is recorded honestly.
  const valid = AFTERCARE_UUID_PATTERN.test(assetId.trim()) && reason.trim().length > 0 && versionValid;

  return (
    <Box
      component="form"
      aria-labelledby="asj-disp-review"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) mutation.mutate();
      }}
      sx={{ display: 'grid', gap: 2 }}
    >
      <Typography id="asj-disp-review" variant="h6" component="h3">
        Review the disposal candidate
      </Typography>
      <TextField label="Asset id" value={assetId} onChange={(e) => setAssetId(e.target.value)} required />
      <TextField select label="Disposal method" value={method} onChange={(e) => setMethod(e.target.value as DisposalMethod)} required>
        {DISPOSAL_METHODS.map((m) => (
          <MenuItem key={m} value={m}>
            {DISPOSAL_METHOD_LABEL[m]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        multiline
        minRows={2}
        inputProps={{ maxLength: 1000 }}
        required
      />
      <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
        <Typography component="legend" variant="subtitle2">
          Current reviews
        </Typography>
        <FormGroup>
          {(['valuation', 'data', 'safety'] as const).map((k) => (
            <FormControlLabel
              key={k}
              control={
                <Checkbox
                  checked={review[k]}
                  onChange={(e) => setReview((r) => ({ ...r, [k]: e.target.checked }))}
                />
              }
              label={`${k[0].toUpperCase()}${k.slice(1)} review is current`}
            />
          ))}
        </FormGroup>
        {!reviewed ? (
          <Typography variant="body2" color="warning.main" role="note">
            All three reviews must be current; otherwise the server refuses the request.
          </Typography>
        ) : null}
      </Box>
      <TextField
        label="Current custody version"
        value={baseCustodyVersion}
        onChange={(e) => setVersion(e.target.value.trim())}
        error={baseCustodyVersion.length > 0 && !versionValid}
        helperText="From the asset register."
        inputProps={{ inputMode: 'numeric' }}
        required
      />
      <MutationOutcome error={mutation.error} />
      <Box>
        <Button type="submit" variant="contained" disabled={!valid || mutation.isPending} sx={{ minHeight: 44 }}>
          {mutation.isPending ? 'Requesting…' : 'Request disposal'}
        </Button>
      </Box>
    </Box>
  );
}
