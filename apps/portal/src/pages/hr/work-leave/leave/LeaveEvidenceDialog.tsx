/**
 * FR-012 / US-43.7: restricted leave evidence. Offered only when the server
 * marks the viewer as the designated decider; the person confirms first
 * because the server records every read (`leave.evidence.read`). Nothing is
 * cached: closing the dialog discards the evidence.
 */
import { useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import { classifyLeaveError, getLeaveEvidence, type LeaveErrorKind, type LeaveEvidenceView } from '@/lib/api/work-leave/leave';
import { LEAVE_ERROR_COPY, TARGET_SX, dayOf } from './leave-ui.helpers';

type EvidenceState =
  | { status: 'confirm' }
  | { status: 'loading' }
  | { status: 'ready'; view: LeaveEvidenceView }
  | { status: 'failed'; kind: LeaveErrorKind };

export function LeaveEvidenceDialog({ requestId, onClose }: { requestId: string | null; onClose: () => void }) {
  const [state, setState] = useState<EvidenceState>({ status: 'confirm' });

  function close() {
    setState({ status: 'confirm' });
    onClose();
  }

  async function view() {
    if (!requestId) return;
    setState({ status: 'loading' });
    try {
      setState({ status: 'ready', view: await getLeaveEvidence(requestId) });
    } catch (error) {
      setState({ status: 'failed', kind: classifyLeaveError(error) });
    }
  }

  return (
    <Dialog open={requestId !== null} onClose={close} aria-labelledby="evidence-title" fullWidth maxWidth="sm">
      <DialogTitle id="evidence-title">Confidential evidence</DialogTitle>
      <DialogContent>
        {state.status === 'confirm' ? (
          <DialogContentText>
            This evidence may include health or family information. Your access is recorded. Only view it if you need
            it to decide this request.
          </DialogContentText>
        ) : null}
        {state.status === 'loading' ? <CircularProgress aria-label="Loading evidence" /> : null}
        {state.status === 'failed' ? (
          <Alert severity="error" role="alert">
            {LEAVE_ERROR_COPY[state.kind]}
          </Alert>
        ) : null}
        {state.status === 'ready' && state.view.evidence.length === 0 ? (
          <DialogContentText>No evidence reference was given. The requester may provide it to HR.</DialogContentText>
        ) : null}
        {state.status === 'ready' && state.view.evidence.length > 0 ? (
          <List aria-label="Evidence references">
            {state.view.evidence.map((item) => (
              <ListItem key={`${item.evidence_ref}-${item.created_at}`}>
                <ListItemText primary={item.evidence_ref} secondary={`${item.category}, recorded ${dayOf(item.created_at)}`} />
              </ListItem>
            ))}
          </List>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button sx={TARGET_SX} onClick={close}>
          Close
        </Button>
        {state.status === 'confirm' ? (
          <Button sx={TARGET_SX} variant="contained" onClick={() => void view()}>
            View evidence
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
