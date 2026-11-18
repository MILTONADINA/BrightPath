/**
 * Shared review pieces for the recognition (US-03.5) and media (US-03.6)
 * publication screens: the facts read when the screen opens, the blocking
 * publish errors, and the withdraw dialog with a required reason.
 *
 * OPEN QUESTION (feature 03): the API table names no read operation that
 * returns the current consent state, audience and scan state for review. The
 * screens therefore take an injected `loadReviewFacts` reader; with none
 * supplied they show "review facts unavailable" and render no publish control
 * (deny by default). The server re-reads consent, audience and scan state at
 * commit regardless (FR-001); these facts are display-only, never authority
 * (FR-010) and are never sent back in a request body.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { hasErrorCode, readActivityError } from './activitiesApi';
import { formatSchoolTime, StateChip, useSingleFlightIntent } from './ActivityPanelStates';

export type ConsentState = 'CURRENT' | 'REVOKED' | 'MISSING' | 'UNKNOWN';
export type ScanState = 'CLEAN' | 'PENDING' | 'INFECTED' | 'UNKNOWN';

export interface PublicationReviewFacts {
  consent_state: ConsentState;
  audience: string;
  read_at: string;
  scan_state?: ScanState;
}

export type ReviewFactsLoader = () => Promise<PublicationReviewFacts>;

const CONSENT_LABEL: Record<ConsentState, string> = {
  CURRENT: 'Consent current',
  REVOKED: 'Consent revoked',
  MISSING: 'No consent on record',
  UNKNOWN: 'Consent unknown',
};

const SCAN_LABEL: Record<ScanState, string> = {
  CLEAN: 'Scan passed',
  PENDING: 'Scan pending',
  INFECTED: 'Scan failed',
  UNKNOWN: 'Scan state unknown',
};

/**
 * Reads the review facts once, when the screen opens (feature 03 Screen
 * Requirements: "read at open time"). A later change is caught by the
 * server's commit-time re-read, not by polling here. Remount the screen
 * (for example with a React key) to review a different object.
 */
export function useReviewFacts(loader: ReviewFactsLoader | undefined) {
  const loaderRef = useRef(loader);
  const [facts, setFacts] = useState<PublicationReviewFacts | null>(null);
  const [status, setStatus] = useState<'unavailable' | 'loading' | 'ready' | 'error'>(
    loader ? 'loading' : 'unavailable',
  );
  useEffect(() => {
    const read = loaderRef.current;
    if (!read) return undefined;
    let live = true;
    read()
      .then((value) => {
        if (!live) return;
        setFacts(value);
        setStatus('ready');
      })
      .catch(() => {
        if (live) setStatus('error');
      });
    return () => {
      live = false;
    };
  }, []);
  return { facts, status };
}

export function ReviewFactsView(props: {
  facts: PublicationReviewFacts | null;
  status: 'unavailable' | 'loading' | 'ready' | 'error';
  showScan: boolean;
}) {
  const { facts, status, showScan } = props;
  if (status === 'unavailable') {
    return (
      <Alert severity="info">
        Review facts are unavailable: no consent or audience read is enabled for this screen, so
        publishing is off.
      </Alert>
    );
  }
  if (status === 'loading') return <Typography role="status">Reading current consent...</Typography>;
  if (status === 'error' || !facts) {
    return <Alert severity="error">Current consent could not be read, so publishing is off.</Alert>;
  }
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" aria-label="Facts read when this screen opened">
      <StateChip label={CONSENT_LABEL[facts.consent_state]} />
      <StateChip label={`Audience: ${facts.audience}`} />
      {showScan ? <StateChip label={SCAN_LABEL[facts.scan_state ?? 'UNKNOWN']} /> : null}
      <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center' }}>
        Read at {formatSchoolTime(facts.read_at)}
      </Typography>
    </Stack>
  );
}

export type PublishBlock = 'CONSENT_CHANGED' | 'AUDIENCE_WIDENED' | 'SCAN_UNUSABLE' | null;

export function publishBlockFor(error: unknown): PublishBlock {
  if (hasErrorCode(error, 'CONSENT_REVOKED')) return 'CONSENT_CHANGED';
  if (hasErrorCode(error, 'AUDIENCE_WIDENED')) return 'AUDIENCE_WIDENED';
  if (hasErrorCode(error, 'SCAN_UNUSABLE')) return 'SCAN_UNUSABLE';
  return null;
}

export function PublishBlockAlert({ block }: { block: PublishBlock }) {
  if (!block) return null;
  const copy = {
    CONSENT_CHANGED: {
      title: 'Consent changed since review',
      body: 'Consent was withdrawn or changed after this review was opened. Nothing was published and the private record is unchanged. A new review is needed after new consent.',
    },
    AUDIENCE_WIDENED: {
      title: 'Audience is wider than consent allows',
      body: 'The audience is wider than the one consent covers. Nothing was published. Start a new review for the permitted audience.',
    },
    SCAN_UNUSABLE: {
      title: 'Image cannot be used',
      body: 'The image has not passed its safety scan. Nothing was published and the private copy is kept.',
    },
  }[block];
  return (
    <Alert severity="error" role="alert">
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.body}
    </Alert>
  );
}

export function PublicationWithdrawDialog(props: {
  open: boolean;
  title: string;
  explanation: string;
  onClose: () => void;
  onWithdraw: (input: { reason: string; intent_id: string }) => Promise<unknown>;
  onWithdrawn: () => void;
}) {
  const { open, title, explanation, onClose, onWithdraw, onWithdrawn } = props;
  const flight = useSingleFlightIntent();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
      flight.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const trimmed = reason.trim();
  const confirm = async () => {
    if (!trimmed) return;
    setError(null);
    try {
      const done = await flight.run((intent_id) => onWithdraw({ reason: trimmed, intent_id }));
      if (done !== undefined) onWithdrawn();
    } catch (failure) {
      setError(readActivityError(failure).message ?? 'The withdrawal was not confirmed. Try again.');
    }
  };

  return (
    <Dialog open={open} onClose={flight.pending ? undefined : onClose} aria-labelledby="publication-withdraw-title">
      <DialogTitle id="publication-withdraw-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{explanation}</DialogContentText>
        <TextField label="Reason for withdrawal" required fullWidth multiline minRows={2}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            flight.reset();
          }}
          helperText="A reason is required. Do not include names or personal details."
          slotProps={{ htmlInput: { maxLength: 500 } }} />
        {error ? <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={flight.pending}>Cancel</Button>
        <Button variant="contained" color="warning" onClick={() => void confirm()}
          disabled={!trimmed || flight.pending}>
          {flight.pending ? 'Withdrawing...' : 'Withdraw'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
