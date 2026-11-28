// Kill-switch confirmation for a mentorship event inventory (FR-007).
// One intent per confirmation: a lost response keeps the same intent id and
// offers only "Check status", which replays the identical request.

import { useCallback } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { killEventInventory, type EventInventoryKill } from '@/lib/api/alumni-programme-report';
import { useMentorshipIntent } from '../mentorship/useMentorshipIntent';
import { TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import type { ReportError } from './programme-report-ui';
import { REPORT_ERROR_TEXT } from './programme-report-ui.helpers';

export interface InventoryKillDialogProps {
  open: boolean;
  inventoryId: string;
  onClose: () => void;
  onKilled: (result: EventInventoryKill) => void;
  onDenied: (error: ReportError) => void;
}

function asReportError(e: { kind: ReportError['kind']; code: string | null }): ReportError {
  return e.code === 'MENTORSHIP.INVENTORY_NOT_ACTIVE' ? { kind: 'inventory-not-active', code: e.code } : e;
}

export default function InventoryKillDialog({ open, inventoryId, onClose, onKilled, onDenied }: InventoryKillDialogProps) {
  const send = useCallback((id: string, intentId: string) => killEventInventory(id, intentId), []);
  const intent = useMentorshipIntent<string, EventInventoryKill>(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const error = intent.error ? asReportError(intent.error) : null;

  const confirm = async () => {
    const out = checking ? await intent.checkStatus() : await intent.submit(inventoryId);
    if (out.result) {
      intent.reset();
      onKilled(out.result);
      return;
    }
    if (out.error && (out.error.kind === 'capability' || out.error.kind === 'release-disabled')) {
      onDenied(asReportError(out.error));
    }
  };

  const close = () => {
    if (busy) return;
    // An unconfirmed (checking) intent is kept so reopening cannot mint a second one.
    if (!checking) intent.reset();
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="inventory-kill-title" aria-describedby="inventory-kill-text">
      <DialogTitle id="inventory-kill-title">Stop collection for this inventory?</DialogTitle>
      <DialogContent>
        <DialogContentText id="inventory-kill-text">
          The kill switch stops collection and projection for every measure this inventory covers.
          Measures it covered will then read &quot;Not collected&quot;. Recorded events are kept under the
          inventory&apos;s retention rule. This cannot be undone here; a new inventory needs a separate
          approval.
        </DialogContentText>
        {error && (
          <Alert severity={checking ? 'warning' : 'error'} role="alert" sx={{ mt: 2 }} data-error-kind={error.kind}>
            {REPORT_ERROR_TEXT[error.kind]}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy} sx={TARGET_SX}>
          Cancel
        </Button>
        <Button color="error" variant="contained" onClick={() => void confirm()} disabled={busy} sx={TARGET_SX}>
          {busy ? 'Stopping…' : checking ? 'Check status' : 'Stop collection'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
