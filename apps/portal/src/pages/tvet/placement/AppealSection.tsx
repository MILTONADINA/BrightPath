/**
 * US-92.6 appeal path (staff side). An appeal targets the latest published
 * result version; its resolution publishes a new superseding version and
 * never overwrites the appealed one. Who may open or resolve is decided by
 * the backend capability grants (deny by default); this view only offers the
 * control and shows the typed refusal. The pending appeal and the appeal
 * history come from GET /tvet/attachments/:id/results/appeals (FR-013).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  fetchAppeals,
  PLACEMENT_OUTCOME_KINDS,
  type PlacementAppealDecision,
  type PlacementAppealRecord,
  type PlacementOutcomeKind,
  type PlacementResultProjectionState,
  type PlacementResultVersion,
} from '@/lib/api/tvet/placement-detail';
import {
  placementDetailKeys,
  useOpenPlacementAppeal,
  useOperationIntent,
  useResolvePlacementAppeal,
} from '@/hooks/useTvet/placementDetail';
import { OUTCOME_LABEL } from './placementCopy';
import { classifyPlacementError, type PlacementError } from './placementErrors';
import { RefusalAlert } from './PlacementStateViews';

export interface AppealSectionProps {
  placementId: string;
  latest: PlacementResultVersion | null;
  projectionState: PlacementResultProjectionState | undefined;
  onReload: () => void;
}

export const appealsKey = (id: string) => [...placementDetailKeys.all(id), 'appeals'] as const;
const APPEAL_PAGE = 25;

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
  const appeals = useQuery({
    queryKey: appealsKey(placementId),
    queryFn: () => fetchAppeals(placementId, { limit: APPEAL_PAGE }),
    enabled: !!placementId,
    retry: false,
  });
  const [grounds, setGrounds] = useState('');
  const [opened, setOpened] = useState<PlacementAppealRecord | null>(null);
  const appealRows = Array.isArray(appeals.data?.data) ? appeals.data.data : null;
  const serverPending = appealRows?.find((a) => a.pending && a.result_version_id === latest?.id) ?? null;
  // A just-opened appeal is used only until the read returns it.
  const appeal: PlacementAppealRecord | null = serverPending ?? (opened?.result_version_id === latest?.id ? opened : null);
  const appealsError = appeals.error ? classifyPlacementError(appeals.error) : null;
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
      setOpened(created);
      setGrounds('');
    } catch (err) {
      fail(err, openIntent.renew);
    }
  };

  let resolveBlocked: string | null = null;
  if (!appeal) resolveBlocked = projectionState !== 'appeal_pending'
    ? 'There is no pending appeal to resolve.'
    : appeals.isLoading
      ? 'Loading the pending appeal.'
      : appealsError?.kind === 'denied'
        ? 'You are not permitted to read appeals, so the pending appeal cannot be resolved from here.'
        : 'The pending appeal could not be read. Reload and try again.';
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
      setOpened(null);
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
      {error && <RefusalAlert error={error} onReload={() => { setError(null); onReload(); void appeals.refetch(); }} />}
      {appealsError && appealsError.kind !== 'denied' && (
        <Typography variant="body2" color="error" role="alert" sx={{ my: 1 }}>
          Appeals could not be loaded.{' '}
          <Button size="small" onClick={() => void appeals.refetch()} sx={{ minHeight: 48 }}>Retry</Button>
        </Typography>
      )}
      {appealsError?.kind === 'denied' && (
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>You are not permitted to read appeals for this placement.</Typography>
      )}
      {appealRows && appealRows.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>No appeal has been opened.</Typography>
      )}
      {appealRows && appealRows.length > 0 && (
        <List dense aria-label="Appeals, newest first">
          {appealRows.map((a) => (
            <ListItem key={a.id} disableGutters>
              <ListItemText primary={a.grounds} secondary={`Opened ${a.created_at.slice(0, 10)}`} />
              <Chip size="small" variant="outlined" label={a.pending ? 'Pending' : 'Resolved'} color={a.pending ? 'warning' : 'default'} />
            </ListItem>
          ))}
        </List>
      )}
      {appeals.data?.next_cursor && (
        <Typography variant="caption" color="text.secondary">Showing the {APPEAL_PAGE} most recent appeals.</Typography>
      )}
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
