/**
 * Shared Feature 58 aftercare panel states: loading skeleton, empty,
 * error-with-retry, denied (disabled operation or missing capability) and
 * the portal online-only banner. Denied is decided from the error code.
 */
import { useCallback, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  classifyAftercareError,
  explainAftercareCode,
  missingInputsOf,
  type AftercareError,
} from './aftercare-errors';

export function PanelSkeleton({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" aria-label={label} sx={{ py: 1 }}>
      <Skeleton variant="text" width="40%" height={32} />
      <Skeleton variant="rectangular" height={48} sx={{ my: 1 }} />
      <Skeleton variant="rectangular" height={48} sx={{ my: 1 }} />
      <Skeleton variant="rectangular" height={48} sx={{ my: 1 }} />
    </Box>
  );
}

export function PanelEmpty({ title, body }: { title: string; body: string }) {
  return (
    <Box role="status" sx={{ py: 3, textAlign: 'center' }}>
      <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {body}
      </Typography>
    </Box>
  );
}

export function OnlineOnlyBanner({ online = true }: { online?: boolean }) {
  if (!online) {
    return (
      <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
        You are offline. These actions need a connection and are never queued on this device; nothing
        you submit now will be applied.
      </Alert>
    );
  }
  return (
    <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
      Online only: these actions are checked by the server when you submit and are never queued
      on this device.
    </Alert>
  );
}

/** Disabled operation or missing capability; never shows protected data. */
export function DeniedState({ error }: { error: AftercareError }) {
  const disabled = error.kind === 'DISABLED';
  return (
    <Alert severity="warning" role="alert" sx={{ my: 1 }}>
      <AlertTitle>{disabled ? 'Not enabled for this school' : 'Access denied'}</AlertTitle>
      {disabled
        ? 'This operation is not enabled in the active release. Ask your administrator.'
        : 'You do not have the capability for this action in this school.'}
      <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
        Code: {error.code}
      </Typography>
    </Alert>
  );
}

export function ErrorWithRetry({
  error,
  onRetry,
  title = 'Could not load',
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const classified = classifyAftercareError(error);
  if (classified.kind === 'DISABLED' || classified.kind === 'DENIED') {
    return <DeniedState error={classified} />;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      sx={{ my: 1 }}
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 44 }}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{title}</AlertTitle>
      {explainAftercareCode(classified.code) ?? classified.message}
    </Alert>
  );
}

/**
 * Mutation outcome. An uncoded failure is indeterminate: the server may have
 * applied it, so the same intent must be retried, never a new one.
 */
export function MutationOutcome({ error }: { error: unknown }) {
  if (!error) return null;
  const c = classifyAftercareError(error);
  if (c.kind === 'DISABLED' || c.kind === 'DENIED') return <DeniedState error={c} />;
  if (c.kind === 'NETWORK') {
    return (
      <Alert severity="warning" role="alert" sx={{ my: 1 }}>
        <AlertTitle>Outcome not confirmed</AlertTitle>
        The server did not confirm this action. Nothing has changed on this screen. Submit again:
        the same request id is reused, so it cannot be applied twice.
      </Alert>
    );
  }
  const missing = missingInputsOf(c);
  return (
    <Alert severity="error" role="alert" sx={{ my: 1 }}>
      <AlertTitle>Refused</AlertTitle>
      {explainAftercareCode(c.code) ?? c.message}
      {missing.length > 0 ? (
        <Box component="ul" sx={{ m: 0, pl: 2 }} aria-label="Missing inputs">
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </Box>
      ) : null}
      <Typography variant="caption" component="p">
        Code: {c.code}
      </Typography>
    </Alert>
  );
}

/**
 * A stable intent id for one logical submission. It survives retries of the
 * same inputs and is renewed when the inputs change or after a success.
 */
export function useStableIntent(inputsKey: string): { intentId: string; renew: () => void } {
  const [generation, setGeneration] = useState(0);
  const intentId = useMemo(
    () => crypto.randomUUID(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inputsKey, generation],
  );
  const renew = useCallback(() => setGeneration((g) => g + 1), []);
  return { intentId, renew };
}

/** Whether a query/mutation error is a denial that replaces the panel. */
export function isDenial(error: unknown): boolean {
  if (!error) return false;
  const kind = classifyAftercareError(error).kind;
  return kind === 'DISABLED' || kind === 'DENIED';
}
