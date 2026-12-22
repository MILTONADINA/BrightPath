/**
 * Create-ticket dialog (FR-006, FR-007; spec Screen Requirements).
 *
 * - Bounded fields: title 1..120, description 0..4000; closed category and
 *   priority vocabularies. The server is authoritative; these are UX mirrors.
 * - A visible notice asks people not to paste passwords or codes, and any
 *   ICT.CONTENT.REDACTED notice the server returns is shown before closing.
 * - One intent id per user intent, sent as Idempotency-Key and intent_id. After
 *   a lost response the form is locked and "Retry" re-sends the same intent.
 * - Offline: submit is disabled; nothing is queued.
 * - MUI Dialog traps focus, closes on Escape and returns focus to the opener.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useCreateIctTicket } from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  ICT_LIMITS, ICT_TICKET_CATEGORIES, ICT_TICKET_PRIORITIES,
  type IctRedactionNotice, type IctTicketCategory, type IctTicketPriority,
} from '@/components/ict-support/ict-types';
import { ICT_CATEGORY_LABEL, ICT_PRIORITY_LABEL } from '@/components/ict-support/ict-format';
import { useIctIntent } from '@/components/ict-support/ict-intent';
import { classifyIctWriteError, isIctIndeterminate, type IctErrorInfo } from '@/components/ict-support/ict-errors';
import { IctErrorAlert } from '@/components/ict-support/IctViewStates';
import { ICT_TARGET_SX } from '@/components/ict-support/IctViewStates.helpers';

interface Draft {
  title: string;
  description: string;
  category: IctTicketCategory | '';
  priority: IctTicketPriority;
}

const EMPTY_DRAFT: Draft = { title: '', description: '', category: '', priority: 'normal' };

function validateTicketDraft(draft: Draft): Partial<Record<keyof Draft, string>> {
  const errors: Partial<Record<keyof Draft, string>> = {};
  const title = draft.title.trim();
  if (title.length < 1) errors.title = 'Enter a title.';
  else if (title.length > ICT_LIMITS.titleMax) errors.title = `Use ${ICT_LIMITS.titleMax} characters or fewer.`;
  if (draft.description.length > ICT_LIMITS.descriptionMax) {
    errors.description = `Use ${ICT_LIMITS.descriptionMax} characters or fewer.`;
  }
  if (!draft.category) errors.category = 'Choose a category.';
  return errors;
}

export interface TicketDialogProps {
  open: boolean;
  onClose: () => void;
}

export function TicketDialog({ open, onClose }: TicketDialogProps) {
  const online = useOnlineStatus();
  const intent = useIctIntent();
  const create = useCreateIctTicket();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<IctErrorInfo | null>(null);
  const [redaction, setRedaction] = useState<IctRedactionNotice | null>(null);

  const errors = validateTicketDraft(draft);
  const locked = failure !== null && isIctIndeterminate(failure.kind);
  const fieldError = (name: keyof Draft) => (touched ? errors[name] : undefined) ?? failure?.fieldErrors[name];

  const finish = () => {
    intent.reset();
    setDraft(EMPTY_DRAFT);
    setTouched(false);
    setFailure(null);
    setRedaction(null);
    onClose();
  };

  const handleClose = () => {
    if (create.isPending) return;
    // Abandoning an indeterminate intent: the outcome is reconciled on next load.
    finish();
  };

  const submit = () => {
    setTouched(true);
    if (Object.keys(errors).length > 0 || !online || !draft.category) return;
    const intentId = intent.get();
    setFailure(null);
    create.mutate(
      {
        intentId,
        input: {
          title: draft.title.trim(),
          description: draft.description === '' ? undefined : draft.description,
          category: draft.category,
          priority: draft.priority,
        },
      },
      {
        onSuccess: (result) => {
          intent.reset();
          if (result.redaction) setRedaction(result.redaction);
          else finish();
        },
        onError: (error) => {
          const info = classifyIctWriteError(error);
          if (!isIctIndeterminate(info.kind)) intent.reset();
          setFailure(info);
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" aria-labelledby="ict-ticket-dialog-title">
      <DialogTitle id="ict-ticket-dialog-title">New support ticket</DialogTitle>
      {redaction ? (
        <>
          <DialogContent>
            <Alert severity="warning" role="alert" data-testid="ict-redaction-notice">
              Your ticket was saved. {redaction.message}
              {redaction.removed.length > 0 && ` Removed: ${redaction.removed.join(', ')}.`}
              {' '}If you pasted a password or code, change it now.
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={finish} variant="contained" sx={ICT_TARGET_SX}>Close</Button>
          </DialogActions>
        </>
      ) : (
        <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert severity="info" data-testid="ict-no-secrets-notice">
              Do not paste passwords, codes, recovery links or other secrets. Describe the problem only.
            </Alert>
            {!online && (
              <Alert severity="warning" role="status">You are offline. The ticket cannot be sent until you are back online.</Alert>
            )}
            <TextField
              label="Title" required autoFocus value={draft.title} disabled={locked}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              error={!!fieldError('title')}
              helperText={fieldError('title') ?? `${draft.title.trim().length} of ${ICT_LIMITS.titleMax} characters`}
            />
            <TextField
              select label="Category" required value={draft.category} disabled={locked}
              onChange={(e) => setDraft({ ...draft, category: e.target.value as IctTicketCategory })}
              error={!!fieldError('category')} helperText={fieldError('category')}
            >
              {ICT_TICKET_CATEGORIES.map((c) => <MenuItem key={c} value={c} sx={{ minHeight: 48 }}>{ICT_CATEGORY_LABEL[c]}</MenuItem>)}
            </TextField>
            <TextField
              select label="Priority" value={draft.priority} disabled={locked}
              onChange={(e) => setDraft({ ...draft, priority: e.target.value as IctTicketPriority })}
            >
              {ICT_TICKET_PRIORITIES.map((p) => <MenuItem key={p} value={p} sx={{ minHeight: 48 }}>{ICT_PRIORITY_LABEL[p]}</MenuItem>)}
            </TextField>
            <TextField
              label="Description" multiline minRows={4} value={draft.description} disabled={locked}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              error={!!fieldError('description')}
              helperText={fieldError('description') ?? `${draft.description.length} of ${ICT_LIMITS.descriptionMax} characters`}
            />
            {failure && (
              <IctErrorAlert info={failure} onRetry={locked ? submit : undefined} retryLabel="Retry same request" />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose} disabled={create.isPending} sx={ICT_TARGET_SX}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={create.isPending || !online} sx={ICT_TARGET_SX}>
              {create.isPending ? 'Sending' : 'Submit ticket'}
            </Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
}
