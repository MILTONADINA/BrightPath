import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { MESSAGES, providerName, type DelegatedOAuthProvider } from './integration-status';
import { followBackendRedirect, startDelegatedConnection } from './integrations-settings-api';

/**
 * Connect dialog. The backend creates the start record and returns the
 * provider redirect; the browser only follows it (FR-001, FR-005). Focus is
 * restored to the triggering control by the caller's `onExited`.
 */
export function ConnectIntegrationDialog(props: {
  provider: DelegatedOAuthProvider | null;
  online: boolean;
  onClose: () => void;
  onExited: () => void;
}) {
  const { provider, online, onClose, onExited } = props;
  const [accountRef, setAccountRef] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (provider) {
      setAccountRef('');
      setError(null);
      setPending(false);
    }
  }, [provider]);

  const submit = async () => {
    if (!provider) return;
    setPending(true);
    setError(null);
    try {
      const url = await startDelegatedConnection(provider, accountRef);
      followBackendRedirect(url);
    } catch {
      // No hint about which check failed (identity-opaque refusal).
      setError(MESSAGES.connectError);
      setPending(false);
    }
  };

  const titleId = 'connect-integration-title';
  const name = provider ? providerName(provider) : '';
  const valid = accountRef.trim().length > 0 && accountRef.trim().length <= 200;

  return (
    <Dialog
      open={provider !== null}
      onClose={pending ? undefined : onClose}
      aria-labelledby={titleId}
      slotProps={{ transition: { onExited } }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id={titleId}>
        {MESSAGES.connectTitle}: {name}
      </DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{MESSAGES.connectBody}</DialogContentText>
        <TextField
          autoFocus
          fullWidth
          label={MESSAGES.accountLabel}
          helperText={MESSAGES.accountHelp}
          value={accountRef}
          onChange={(e) => setAccountRef(e.target.value)}
          disabled={!online || pending}
          inputProps={{ maxLength: 200, autoComplete: 'off' }}
        />
        {error && (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        <Button onClick={onClose} disabled={pending} sx={{ minHeight: 48 }}>
          {MESSAGES.cancel}
        </Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={!online || pending || !valid}
          sx={{ minHeight: 48 }}
        >
          {MESSAGES.connectContinue}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
