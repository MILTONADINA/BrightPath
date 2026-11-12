/**
 * US-92.6 appeal path (staff side). An appeal targets the latest published
 * result version; its resolution publishes a new superseding version and
 * never overwrites the appealed one. Who may open or resolve is decided by
 * the backend capability grants (deny by default); this view only offers the
 * control and shows the typed refusal.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  PLACEMENT_OUTCOME_KINDS,
  type PlacementAppealDecision,
  type PlacementAppealRecord,
  type PlacementOutcomeKind,
  type PlacementResultProjectionState,
  type PlacementResultVersion,
} from '@/lib/api/tvet/placement-detail';
import { useOpenPlacementAppeal, useOperationIntent, useResolvePlacementAppeal } from '@/hooks/useTvet/placementDetail';
import { OUTCOME_LABEL } from './placementCopy';
import { classifyPlacementError, type PlacementError } from './placementErrors';
import { RefusalAlert } from './PlacementStateViews';

export interface AppealSectionProps {
  placementId: string;
  latest: PlacementResultVersion | null;
  projectionState: PlacementResultProjectionState | undefined;
  onReload: () => void;
}

export function openAppealBlockReason(state: PlacementResultProjectionState | undefined, latest: PlacementResultVersion | null): string | null {
  if (!latest || state === 'none' || state === 'outcome_unpublished') return 'Only a published result can be appealed.';
  if (state === 'appeal_pending') return 'An appeal is already pending for this result.';
  return null;
}

export function AppealSection({ placementId, latest, projectionState, onReload }: AppealSectionProps) {
  const open = useOpenPlacementAppeal(placementId);
  const resolve = useResolvePlacementAppeal(placementId);
  const openIntent = useOperationIntent();
  const resolveIntent = useOperationIntent();
  const [grounds, setGrounds] = useState('');
  const [appeal, setAppeal] = useState<PlacementAppealRecord | null>(null);
  const [decision, setDecision] = useState<PlacementAppealDecision | ''>('');
  const [variedTo, setVariedTo] = useState<PlacementOutcomeKind | ''>('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<PlacementError | null>(null);

  const fail = (err: unknown, renew: () => void) => {
    const typed = classifyPlacementError(err);
    setError(typed);
    if (!typed.retrySameIntent) renew();
  };

  const openBlocked = openAppealBlockReason(projectionState, latest) ?? (grounds.trim() === '' ? 'Write the grounds for the appeal.' : null);
  const submitOpen = async () => {
    if (openBlocked || !latest) return;
    setError(null);
    try {
      const created = await open.mutateAsync({ intent_id: openIntent.intent, result_version_id: latest.id, grounds: grounds.trim() });
      openIntent.renew();
      setAppeal(created);
      setGrounds('');
    } catch (err) {
      fail(err, openIntent.renew);
    }
  };

  // OQ-92-PD-6: there is no appeal read, so only an appeal opened in this session can be resolved here.
  let resolveBlocked: string | null = null;
  if (!appeal) resolveBlocked = projectionState === 'appeal_pending'
    ? 'This appeal was opened elsewhere and cannot be read here yet.'
    : 'There is no pending appeal to resolve.';
  else if (decision === '') resolveBlocked = 'Choose upheld or varied.';
  else if (decision === 'varied' && (variedTo === '' || variedTo === latest?.outcome_kind)) resolveBlocked = 'Choose a different outcome for a varied decision.';
  else if (reason.trim() === '') resolveBlocked = 'Give a reason for the decision.';

  const submitResolve = async () => {
    if (resolveBlocked || !appeal || !latest || decision === '') return;
    setError(null);
    try {
      await resolve.mutateAsync({
        appealId: appeal.id,
        input: {
          intent_id: resolveIntent.intent,
          base_result_version: latest.version_no,
          decision,
          outcome_kind: decision === 'varied' ? (variedTo as PlacementOutcomeKind) : null,
          reason: reason.trim(),
        },
      });
      resolveIntent.renew();
      setAppeal(null);
      setDecision('');
      setVariedTo('');
      setReason('');
    } catch (err) {
      fail(err, resolveIntent.renew);
    }
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="subtitle1" component="h3">Appeal</Typography>
      {error && <RefusalAlert error={error} onReload={() => { setError(null); onReload(); }} />}
      <TextField
        label="Grounds for appeal"
        value={grounds}
        onChange={(e) => setGrounds(e.target.value)}
        fullWidth
        multiline
        minRows={2}
        inputProps={{ maxLength: 4000 }}
        disabled={openAppealBlockReason(projectionState, latest) !== null}
        sx={{ my: 1 }}
      />
      <Button variant="outlined" onClick={() => void submitOpen()} disabled={openBlocked !== null || open.isPending} aria-describedby={openBlocked ? 'open-appeal-reason' : undefined} sx={{ minHeight: 48 }}>
        Open appeal
      </Button>
      {openBlocked && <Typography id="open-appeal-reason" variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{openBlocked}</Typography>}

      <Box sx={{ mt: 2 }}>
        <Typography variant="body2" sx={{ mb: 1 }}>Resolve the appeal: the decision publishes a new version and keeps the appealed one.</Typography>
        <RadioGroup row aria-label="Appeal decision" value={decision} onChange={(e) => setDecision(e.target.value as PlacementAppealDecision)}>
          <FormControlLabel value="upheld" control={<Radio />} label="Upheld" disabled={!appeal} sx={{ minHeight: 48 }} />
          <FormControlLabel value="varied" control={<Radio />} label="Varied" disabled={!appeal} sx={{ minHeight: 48 }} />
        </RadioGroup>
        {decision === 'varied' && (
          <TextField select label="Varied outcome" value={variedTo} onChange={(e) => setVariedTo(e.target.value as PlacementOutcomeKind)} fullWidth sx={{ my: 1 }}>
            {PLACEMENT_OUTCOME_KINDS.filter((k) => k !== latest?.outcome_kind).map((k) => (
              <MenuItem key={k} value={k} sx={{ minHeight: 48 }}>{OUTCOME_LABEL[k]}</MenuItem>
            ))}
          </TextField>
        )}
        <TextField label="Decision reason" value={reason} onChange={(e) => setReason(e.target.value)} fullWidth multiline minRows={2} inputProps={{ maxLength: 2000 }} disabled={!appeal} sx={{ my: 1 }} />
        <Button variant="outlined" onClick={() => void submitResolve()} disabled={resolveBlocked !== null || resolve.isPending} aria-describedby={resolveBlocked ? 'resolve-appeal-reason' : undefined} sx={{ minHeight: 48 }}>
          Record appeal decision
        </Button>
        {resolveBlocked && <Typography id="resolve-appeal-reason" variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{resolveBlocked}</Typography>}
      </Box>
    </Box>
  );
}
