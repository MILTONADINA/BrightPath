/**
 * Dialog shell for one event-operation form. MUI Dialog returns focus to the
 * button that opened it on close (focus restoration). While an attempt is
 * pending or indeterminate the dialog cannot be dismissed silently: the
 * operator must reconcile first, so the outcome is never lost.
 */
import type { ReactNode } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';

import { TARGET_SX } from './ops-shared';

interface OpsDialogProps {
  open: boolean;
  title: string;
  submitLabel: string;
  canSubmit: boolean;
  locked: boolean;
  onSubmit: () => void;
  onClose: () => void;
  outcome: ReactNode;
  children: ReactNode;
}

export function OpsDialog({ open, title, submitLabel, canSubmit, locked, onSubmit, onClose, outcome, children }: OpsDialogProps) {
  const titleId = `ev48-dialog-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <Dialog open={open} onClose={locked ? undefined : onClose} aria-labelledby={titleId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <Box
          component="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit && !locked) onSubmit();
          }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}
        >
          {children}
          {outcome}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={locked} sx={TARGET_SX}>
          Close
        </Button>
        <Button variant="contained" onClick={onSubmit} disabled={!canSubmit || locked} sx={TARGET_SX}>
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** `datetime-local` value for now, in local time. */
export function nowLocalInput(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

/** Convert a `datetime-local` value to a strict UTC ISO instant, or null. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
