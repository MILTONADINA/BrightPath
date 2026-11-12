/**
 * US-92.1/US-92.2/US-92.3: approve and start. Both buttons are always shown;
 * when unavailable they are disabled with the reason as visible text. The
 * approval is one reasoned decision bound to `base_version` and an operation
 * identity; start revalidates authority on the server and a refusal shows the
 * placement as under review.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { PlacementEvidenceGap, PlacementRecord } from '@/lib/api/tvet/placement-detail';
import { useApprovePlacement, useOperationIntent, useStartPlacement } from '@/hooks/useTvet/placementDetail';
import { classifyPlacementError, type PlacementError } from './placementErrors';
import { approveBlockReason, startBlockReason } from './placementGuards';
import { RefusalAlert } from './PlacementStateViews';

export interface PlacementTransitionsProps {
  placement: PlacementRecord;
  gaps: PlacementEvidenceGap[] | null;
  onGaps: (gaps: PlacementEvidenceGap[] | null) => void;
  onReload: () => void;
}

function ActionWithReason(props: { id: string; label: string; reason: string | null; busy: boolean; onClick: () => void }) {
  const reasonId = `${props.id}-reason`;
  return (
    <Box sx={{ minWidth: 220, flex: '1 1 220px' }}>
      <Button
        variant="contained"
        onClick={props.onClick}
        disabled={props.reason !== null || props.busy}
        aria-describedby={props.reason ? reasonId : undefined}
        sx={{ minHeight: 48 }}
      >
        {props.busy ? `${props.label}…` : props.label}
      </Button>
      {props.reason && (
        <Typography id={reasonId} variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {props.reason}
        </Typography>
      )}
    </Box>
  );
}

export function PlacementTransitions({ placement, gaps, onGaps, onReload }: PlacementTransitionsProps) {
  const approve = useApprovePlacement(placement.id);
  const start = useStartPlacement(placement.id);
  const approveIntent = useOperationIntent();
  const startIntent = useOperationIntent();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<PlacementError | null>(null);

  const handleRefusal = (err: unknown, renew: () => void) => {
    const typed = classifyPlacementError(err);
    setError(typed);
    if (typed.gaps) onGaps(typed.gaps);
    if (!typed.retrySameIntent) renew();
    return typed;
  };

  const submitApproval = async () => {
    setError(null);
    try {
      await approve.mutateAsync({
        intent_id: approveIntent.intent,
        base_version: placement.placement_version as number,
        reason: reason.trim(),
      });
      approveIntent.renew();
      setDialogOpen(false);
      setReason('');
      onGaps(null);
    } catch (err) {
      const typed = handleRefusal(err, approveIntent.renew);
      if (typed.kind !== 'indeterminate' && typed.kind !== 'invalid') setDialogOpen(false);
    }
  };

  const submitStart = async () => {
    setError(null);
    try {
      await start.mutateAsync({ intent_id: startIntent.intent });
      startIntent.renew();
      onGaps(null);
    } catch (err) {
      const typed = handleRefusal(err, startIntent.renew);
      // A start refused by revalidation marks the placement under review on the server.
      if (typed.kind === 'evidence_gap') setError({ ...typed, kind: 'under_review', message: classifyUnderReview() });
    }
  };

  const approveReason = approveBlockReason(placement, gaps);
  const startReason = startBlockReason(placement, gaps);
  const startLabel = placement.under_review ? 'Revalidate and start' : 'Start placement';

  return (
    <Box component="section" aria-labelledby="placement-actions-heading" sx={{ mt: 3 }}>
      <Typography id="placement-actions-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Decisions
      </Typography>
      {error && !dialogOpen && (
        <RefusalAlert
          error={error}
          onReload={() => { setError(null); onReload(); }}
          onRetry={() => void submitStart()}
        />
      )}
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <ActionWithReason
          id="placement-approve"
          label="Approve placement"
          reason={approveReason}
          busy={approve.isPending}
          onClick={() => { setError(null); setDialogOpen(true); }}
        />
        <ActionWithReason
          id="placement-start"
          label={startLabel}
          reason={startReason}
          busy={start.isPending}
          onClick={() => void submitStart()}
        />
      </Box>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} aria-labelledby="approve-dialog-title" fullWidth maxWidth="sm">
        <DialogTitle id="approve-dialog-title">Approve this placement</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Your decision is recorded once with your reason, against version {placement.placement_version} of this
            placement. The server checks the site and plan evidence again and refuses the approval if anything
            changed, is missing, or if you have a conflict of interest.
          </DialogContentText>
          {error && dialogOpen && <RefusalAlert error={error} onRetry={() => void submitApproval()} />}
          <TextField
            label="Reason for approval"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            fullWidth
            multiline
            minRows={3}
            inputProps={{ maxLength: 1000 }}
            helperText={`${reason.length}/1000`}
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} sx={{ minHeight: 48 }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => void submitApproval()}
            disabled={reason.trim().length === 0 || approve.isPending}
            sx={{ minHeight: 48 }}
          >
            Record approval
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function classifyUnderReview(): string {
  return 'This placement is under review: its site or plan authority is no longer current, so it was not started. Restore current evidence listed in the checklist, then try again.';
}
