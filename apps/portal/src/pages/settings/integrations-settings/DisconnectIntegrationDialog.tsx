import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { MESSAGES, providerName, type DelegatedOAuthProvider } from './integration-status';
import { disconnectDelegatedConnection } from './integrations-settings-api';

function newIntentKey(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Confirmation that names the effect before the backend deletes the stored
 * connection and invalidates dependent decisions. One idempotency key per
 * confirmation intent, reused on retry.
 */
export function DisconnectIntegrationDialog(props: {
  provider: DelegatedOAuthProvider | null;
  online: boolean;
  onClose: () => void;
  onExited: () => void;
  onDisconnected: () => void;
}) {
  const { provider, online, onClose, onExited, onDisconnected } = props;
  const [intentKey, setIntentKey] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (provider) {
      setIntentKey(newIntentKey());
      setError(null);
      setPending(false);
    }
  }, [provider]);

  const confirm = async () => {
    if (!provider || !intentKey) return;
    setPending(true);
    setError(null);
    try {
      await disconnectDelegatedConnection(provider, intentKey);
      setPending(false);
      onDisconnected();
    } catch {
      setError(MESSAGES.disconnectError);
      setPending(false);
    }
  };

  const titleId = 'disconnect-integration-title';
  const descriptionId = 'disconnect-integration-description';
  const name = provider ? providerName(provider) : '';

  return (
    <Dialog
      open={provider !== null}
      onClose={pending ? undefined : onClose}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      slotProps={{ transition: { onExited } }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id={titleId}>
        {MESSAGES.disconnectTitle}: {name}
      </DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId}>{MESSAGES.disconnectBody}</DialogContentText>
        {error && (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        <Button autoFocus onClick={onClose} disabled={pending} sx={{ minHeight: 48 }}>
          {MESSAGES.cancel}
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={() => void confirm()}
          disabled={!online || pending || !intentKey}
          sx={{ minHeight: 48 }}
        >
          {MESSAGES.disconnectConfirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
