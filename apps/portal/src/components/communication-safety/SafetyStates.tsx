/**
 * features/feature-09 Screen Requirements. Shared loading, empty, error,
 * denied and offline states for the communication-safety screens. Status is
 * conveyed by text and icon, never colour alone; alerts use live regions.
 */

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import LockIcon from '@mui/icons-material/Lock';
import InboxIcon from '@mui/icons-material/Inbox';
import { plainErrorMessage, saveErrorMessage } from './errorMessages';
import { TOUCH_TARGET } from './SafetyStates.helpers';

/** Minimum 48 x 48 CSS px touch target (UX_SPEC section 7). */

export const OFFLINE_MESSAGE = 'Online required; nothing is saved here';

export function LoadingState({ label }: { label: string }) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 4, justifyContent: 'center' }}
    >
      <CircularProgress size={24} aria-hidden="true" />
      <Typography>{label}</Typography>
    </Box>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Box role="status" sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
      <InboxIcon aria-hidden="true" sx={{ fontSize: 40 }} />
      <Typography>{message}</Typography>
    </Box>
  );
}

export function ErrorStateBox({
  error,
  title,
  onRetry,
}: {
  error: unknown;
  title: string;
  onRetry?: () => void;
}) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={TOUCH_TARGET}>
            Try again
          </Button>
        ) : undefined
      }
    >
      <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography variant="body2">{plainErrorMessage(error)}</Typography>
    </Alert>
  );
}

/** Shown when the backend refuses (capability not granted or operation disabled). */
export function DeniedState({ message }: { message?: string }) {
  return (
    <Alert severity="warning" role="alert" icon={<LockIcon aria-hidden="true" />}>
      {message ?? 'You do not have access to this area.'}
    </Alert>
  );
}

export function OfflineBanner() {
  return (
    <Alert
      severity="info"
      role="status"
      aria-live="polite"
      icon={<CloudOffIcon aria-hidden="true" />}
      sx={{ mb: 2 }}
    >
      {OFFLINE_MESSAGE}
    </Alert>
  );
}

/** The caller's grants could not be read: never shown as "no access" (INV-TRUTH-001). */
export function GrantReadFailure({
  status,
  onRetry,
}: {
  status: 'failed' | 'release_unavailable';
  onRetry: () => void;
}) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        status === 'failed' ? (
          <Button color="inherit" onClick={onRetry} sx={TOUCH_TARGET}>
            Retry
          </Button>
        ) : undefined
      }
    >
      {status === 'failed' ? 'Could not load. Try again.' : "This is not available in your school's release."}
    </Alert>
  );
}

/** A plain-language error for a failed mutation, announced to screen readers. */
/** The failure of a save: unconfirmed when no answer, a 408 or an uncoded 5xx arrived. */
export function MutationError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert severity="error" role="alert" sx={{ mt: 2 }}>
      {saveErrorMessage(error)}
    </Alert>
  );
}

/** No answer about access is not a refusal: say so and offer another try. */
export function UncheckedState({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="info"
      role="alert"
      action={
        <Button color="inherit" onClick={onRetry} sx={TOUCH_TARGET}>
          Try again
        </Button>
      }
    >
      We could not check your access. Nothing was changed.
    </Alert>
  );
}
