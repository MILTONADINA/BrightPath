/**
 * Shared loading / empty / error / denied / not-enabled states and status
 * labels for the feature 86 casework panels. Status is always text plus an
 * icon, never colour alone; async results are announced through aria-live.
 */
import { useCallback, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Alert, AlertTitle, Box, Chip, Skeleton, Stack, Typography } from '@mui/material';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
  CaseworkApiError,
  newCaseworkIntent,
  toCaseworkError,
} from '@/lib/api/tertiary-attendance-casework-api';
import { errorMessage, t } from './casework-messages';

export type StatusTone = 'ok' | 'pending' | 'denied' | 'error' | 'info';

const TONE_ICON: Record<StatusTone, ReactElement> = {
  ok: <CheckCircleOutlined fontSize="small" aria-hidden />,
  pending: <HourglassEmptyOutlined fontSize="small" aria-hidden />,
  denied: <BlockOutlined fontSize="small" aria-hidden />,
  error: <ErrorOutline fontSize="small" aria-hidden />,
  info: <InfoOutlined fontSize="small" aria-hidden />,
};
const TONE_COLOR = { ok: 'success', pending: 'default', denied: 'warning', error: 'error', info: 'info' } as const;

export function StatusLabel({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <Chip
      icon={TONE_ICON[tone]}
      label={label}
      color={TONE_COLOR[tone]}
      variant="outlined"
      sx={{ minHeight: 32, fontWeight: 500 }}
    />
  );
}

export function CaseworkSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Box role="status" aria-label={t('state.loading')} aria-busy="true" data-testid="casework-skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={40} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}

export function CaseworkEmpty({ message }: { message: string }) {
  return (
    <Box sx={{ py: 3, textAlign: 'center' }} data-testid="casework-empty">
      <Typography color="text.secondary">{message}</Typography>
    </Box>
  );
}

/** Renders the typed error: not-enabled and denied states never disclose the resource. */
export function CaseworkError({ error }: { error: CaseworkApiError }) {
  if (error.kind === 'not_enabled') {
    return (
      <Alert severity="info" icon={TONE_ICON.info} data-testid="casework-not-enabled">
        <AlertTitle>{t('state.not_enabled.title')}</AlertTitle>
        {t('state.not_enabled.body')}
      </Alert>
    );
  }
  if (error.kind === 'denied') {
    return (
      <Alert severity="warning" icon={TONE_ICON.denied} data-testid="casework-denied">
        <AlertTitle>{t('state.denied.title')}</AlertTitle>
        {t('state.denied.body')}
      </Alert>
    );
  }
  if (error.kind === 'not_available') {
    return (
      <Alert severity="info" icon={TONE_ICON.info} data-testid="casework-not-available">
        <AlertTitle>{t('state.not_available')}</AlertTitle>
        {t('state.not_available.body')}
      </Alert>
    );
  }
  return (
    <Alert severity="error" icon={TONE_ICON.error} data-testid={`casework-error-${error.kind}`}>
      <Typography>{errorMessage(error.kind)}</Typography>
      {error.correlationId && (
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          {t('state.error.correlation', { id: error.correlationId })}
        </Typography>
      )}
    </Alert>
  );
}

export function LiveRegion({ children }: { children: ReactNode }) {
  return (
    <Box aria-live="polite" aria-atomic="true">
      {children}
    </Box>
  );
}

export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
      <Typography variant="h3" sx={{ fontSize: '1.1rem', fontWeight: 600, mb: 1.5 }}>
        {title}
      </Typography>
      <Stack spacing={1.5}>{children}</Stack>
    </Box>
  );
}

/**
 * One intent per logical request: the same intent id is reused on retry, and
 * renewed only after success or when the caller starts a new request.
 */
export function useCaseworkIntent() {
  const ref = useRef<string>(newCaseworkIntent());
  const renew = useCallback(() => {
    ref.current = newCaseworkIntent();
  }, []);
  return { current: () => ref.current, renew };
}

export interface CaseworkAction<T> {
  pending: boolean;
  error: CaseworkApiError | null;
  result: T | null;
  run: (fn: () => Promise<T>) => Promise<T | null>;
  reset: () => void;
  setResult: (value: T | null) => void;
}

export function useCaseworkAction<T>(): CaseworkAction<T> {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<CaseworkApiError | null>(null);
  const [result, setResult] = useState<T | null>(null);
  const run = useCallback(async (fn: () => Promise<T>) => {
    setPending(true);
    setError(null);
    try {
      const value = await fn();
      setResult(value);
      return value;
    } catch (e) {
      setError(toCaseworkError(e));
      return null;
    } finally {
      setPending(false);
    }
  }, []);
  const reset = useCallback(() => {
    setError(null);
    setResult(null);
  }, []);
  return { pending, error, result, run, reset, setResult };
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID_PATTERN.test(value.trim());
