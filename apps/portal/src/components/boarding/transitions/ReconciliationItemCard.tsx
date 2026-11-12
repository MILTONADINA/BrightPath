/**
 * One reconciliation item (US-06.8, FR-008): both observations, side by side,
 * and the resolution options the server admits for it. Resolving appends a
 * resolution fact with a reason; it never edits or deletes an observation and
 * closes no incident or health workflow. STALE_VERSION reloads the list so the
 * person reviews the current item before trying again.
 */

import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useResolveReconciliationItem } from '@/hooks/useBoarding/use-reconciliation';
import type { ReconciliationItem, ResolveReconciliationInput } from '@/lib/api/boarding/reconciliation';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { formatDateTime } from './format';
import { useAttemptSubmit } from './useAttemptSubmit';

const KIND_LABELS: Record<string, string> = {
  UNCERTAIN_OCCUPANCY: 'Learner location uncertain',
  TRANSITION_OUT_OF_ORDER: 'Custody steps recorded out of order',
  OVERDUE_RETURN: BOARDING_COPY.overdueLabel,
  RETURN_OVERDUE: BOARDING_COPY.overdueLabel,
  RETURN_DISCREPANCY: 'Return needs review',
};

/** Turn a closed server value (e.g. CONFIRMED_PRESENT) into readable words without inventing meaning. */
export function resolutionLabel(value: string): string {
  const words = value.toLowerCase().split(/[_\s]+/).filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type ResolveVariables = ResolveReconciliationInput & { itemId: string };

interface ReconciliationItemCardProps {
  item: ReconciliationItem;
  online: boolean;
  /** Called after a confirmed resolution; the item then leaves the open list. */
  onResolved?: () => void;
}

export function ReconciliationItemCard({ item, online, onResolved }: ReconciliationItemCardProps) {
  const resolve = useResolveReconciliationItem();
  const { attempt, submit, retry, frozen } = useAttemptSubmit<ResolveVariables>(resolve, online, onResolved);
  const [resolution, setResolution] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const canResolve = item.resolution_options.length > 0;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!canResolve || !item.resolution_options.includes(resolution) || !reason.trim()) return;
    submit({ itemId: item.id, resolution, reason: reason.trim(), baseVersion: item.version });
  };

  const headingId = `reconcile-${item.id}`;
  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby={headingId}>
      <Typography id={headingId} variant="subtitle1" component="h2">
        {KIND_LABELS[item.kind] ?? 'Needs review'}
      </Typography>
      {item.learner_label && (
        <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
          {item.learner_label}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary">
        Listed: {formatDateTime(item.created_at)}
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ my: 2 }} data-testid="observations">
        {item.observations.length === 0 ? (
          <Typography variant="body2">No observation details are available for this item.</Typography>
        ) : (
          item.observations.map((obs, index) => (
            <Box key={`${obs.label}-${index}`} sx={{ flex: 1, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Typography variant="subtitle2" component="p">
                {obs.label}
              </Typography>
              <Typography variant="body2">{obs.value ?? 'Not recorded'}</Typography>
              <Typography variant="caption" component="p">
                Observed: {formatDateTime(obs.observed_at)}
              </Typography>
            </Box>
          ))
        )}
      </Stack>
      <Typography variant="caption" component="p" sx={{ mb: 1 }}>
        Resolving keeps both observations. It does not close any incident or health follow-up.
      </Typography>

      {!canResolve ? (
        <Alert severity="info" data-testid="no-resolution-options">
          No resolution can be recorded for this item here. Follow your school's procedure.
        </Alert>
      ) : (
        <Box component="form" noValidate onSubmit={onSubmit}>
          <RadioGroup aria-label="Resolution" value={resolution} onChange={(e) => setResolution(e.target.value)}>
            {item.resolution_options.map((option) => (
              <FormControlLabel key={option} value={option} control={<Radio />} label={resolutionLabel(option)} disabled={frozen} />
            ))}
          </RadioGroup>
          {touched && !resolution && (
            <Typography variant="caption" color="error" role="alert">
              Choose a resolution.
            </Typography>
          )}
          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={touched && !reason.trim()}
            helperText={touched && !reason.trim() ? 'A reason is required' : ' '}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            disabled={frozen}
            required
            fullWidth
            multiline
            minRows={2}
            sx={{ mt: 1 }}
          />
          <Button type="submit" variant="contained" disabled={!online || frozen} sx={{ minHeight: 48, mt: 1 }}>
            Record resolution
          </Button>
        </Box>
      )}
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.resolutionRecorded}
        retrying={resolve.isPending}
        onRetry={retry}
        onStartAgain={attempt.reset}
      />
    </Paper>
  );
}
