/**
 * FR-003 one-time secret reveal. The secret lives only in the parent's state
 * while this dialog is open; the parent clears it on close. It is announced
 * to assistive technology through an aria-live region, and focus moves to the
 * read-only field so it can be copied by keyboard.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { SECRET_WARNING } from './webhook-view-helpers';

export interface WebhookSecretRevealDialogProps {
  open: boolean;
  /** Null when the server answered an idempotent replay without the secret. */
  secret: string | null;
  title: string;
  onClose: () => void;
}

export function WebhookSecretRevealDialog({ open, secret, title, onClose }: WebhookSecretRevealDialogProps) {
  const fieldRef = useRef<HTMLInputElement | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (!open) setCopyState('idle');
  }, [open]);

  const copy = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopyState('copied');
    } catch {
      fieldRef.current?.select();
      setCopyState('failed');
    }
  };

  const announcement = secret
    ? `Webhook signing secret shown. ${SECRET_WARNING}`
    : 'The secret for this request was already shown and cannot be displayed again.';

  return (
    <Dialog
      open={open}
      onClose={(_event, reason) => {
        // A stray backdrop click must not destroy the only copy of the secret.
        if (reason === 'backdropClick') return;
        onClose();
      }}
      aria-labelledby="webhook-secret-title"
      fullWidth
      maxWidth="sm"
      slotProps={{ transition: { onEntered: () => fieldRef.current?.focus() } }}
    >
      <DialogTitle id="webhook-secret-title">{title}</DialogTitle>
      <DialogContent>
        <Box role="status" aria-live="assertive" aria-atomic="true" sx={visuallyHidden}>
          {open ? announcement : ''}
        </Box>
        {secret ? (
          <>
            <Alert severity="warning" sx={{ mb: 2 }}>
              {SECRET_WARNING}
            </Alert>
            <TextField
              label="Signing secret"
              value={secret}
              fullWidth
              inputRef={fieldRef}
              slotProps={{
                input: {
                  readOnly: true,
                  sx: { fontFamily: 'monospace' },
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title="Copy secret">
                        <IconButton aria-label="Copy secret" onClick={() => void copy()} edge="end">
                          <ContentCopyIcon />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                },
                htmlInput: { 'data-testid': 'webhook-secret-value', spellCheck: false },
              }}
            />
            <Typography variant="body2" role="status" aria-live="polite" sx={{ mt: 1, minHeight: '1.5em' }}>
              {copyState === 'copied' && 'Secret copied to the clipboard.'}
              {copyState === 'failed' && 'Copy failed. The secret is selected; copy it manually.'}
            </Typography>
          </>
        ) : (
          <Alert severity="info">
            The secret for this request was already shown and cannot be displayed again. Rotate the
            secret if you did not save it.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">
          I have saved it
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;
