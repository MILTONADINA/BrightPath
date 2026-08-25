import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import type { APIKeyCreateResponse } from '@/lib/api/sessions';

interface APIKeySecretDialogProps {
  issued: APIKeyCreateResponse | null;
  onClose: () => void;
}

/** One-time display for the plaintext secret; the server stores only its hash. */
export function APIKeySecretDialog({ issued, onClose }: APIKeySecretDialogProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => setCopied(false), [issued?.key.id]);

  const copySecret = async () => {
    if (!issued) return;
    await navigator.clipboard.writeText(issued.secret);
    setCopied(true);
  };

  const unenforced = issued
    ? !issued.enforcement.authenticates_requests ||
      !issued.enforcement.scopes_enforced ||
      !issued.enforcement.rate_limit_enforced ||
      !issued.enforcement.expiry_enforced
    : false;

  return (
    <Dialog open={issued !== null} disableEscapeKeyDown>
      <DialogTitle>Copy this API-key secret now</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          This secret is shown once. BrightPath stores only its hash, so it
          cannot be recovered after this dialog closes.
        </DialogContentText>
        <TextField
          fullWidth
          label="One-time API-key secret"
          value={issued?.secret ?? ''}
          slotProps={{ htmlInput: { readOnly: true } }}
        />
        {unenforced && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            This key is not accepted for API authentication yet. Its scopes,
            rate limit, and expiry are recorded but are not enforced.
            <Box component="ul" sx={{ mb: 0, pl: 2.5 }}>
              {issued?.enforcement.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </Box>
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => void copySecret()} variant="contained">
          {copied ? 'Copied' : 'Copy secret'}
        </Button>
        <Button onClick={onClose} disabled={!copied}>
          I saved it — close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
