/**
 * FR-007: the shared loading / empty / error / offline / denied states used by
 * every ICT view. Plain, locale-neutral copy; status is always stated in text
 * (never colour alone); live regions announce state changes; controls are at
 * least 48 x 48 CSS px; skeleton motion respects prefers-reduced-motion.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ICT_ERROR_COPY, classifyIctError, isIctDeniedKind, type IctErrorInfo } from './ict-errors';

/** WCAG 2.5.5 / UX_SPEC section 7 target size. */
export const ICT_TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

export function useReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}

export function IctOfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <Alert severity="warning" role="status" aria-live="polite" data-testid="ict-offline-banner">
      <AlertTitle>You are offline</AlertTitle>
      Nothing is saved on this device and nothing will be sent later. The support desk works only
      while you are online. Anything you type but do not save is lost if you close this page.
    </Alert>
  );
}

export function IctSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  const reduced = useReducedMotion();
  return (
    <Box role="status" aria-live="polite" aria-busy="true" aria-label={`Loading ${label}`} data-testid="ict-loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={56} animation={reduced ? false : 'pulse'} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}

export function IctEmpty({ title, message }: { title: string; message?: string }) {
  return (
    <Box role="status" sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }} data-testid="ict-empty">
      <Typography component="p" sx={{ fontWeight: 600 }}>{title}</Typography>
      {message && <Typography component="p" variant="body2">{message}</Typography>}
    </Box>
  );
}

export function IctRequestId({ requestId }: { requestId: string | null }) {
  if (!requestId) return null;
  return (
    <Typography component="p" variant="body2" sx={{ mt: 1 }}>
      Reference for support: <Box component="span" sx={{ fontFamily: 'monospace' }}>{requestId}</Box>
    </Typography>
  );
}

export function IctDenied() {
  // Deliberately says nothing about which records, schools or operations exist.
  return (
    <Alert severity="info" role="alert" data-testid="ict-denied">
      <AlertTitle>Not available</AlertTitle>
      {ICT_ERROR_COPY.denied}
    </Alert>
  );
}

export function IctErrorAlert({ info, onRetry, retryLabel = 'Try again' }: {
  info: IctErrorInfo;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  if (isIctDeniedKind(info.kind)) return <IctDenied />;
  return (
    <Alert
      severity="error"
      role="alert"
      data-testid={`ict-error-${info.kind}`}
      action={onRetry ? (
        <Button color="inherit" onClick={onRetry} sx={ICT_TARGET_SX}>{retryLabel}</Button>
      ) : undefined}
    >
      <AlertTitle>{info.kind === 'no_response' ? 'Outcome unknown' : 'Problem'}</AlertTitle>
      {ICT_ERROR_COPY[info.kind]}
      {info.retryAfterSeconds !== null && (
        <Typography component="p" variant="body2">You can try again in {info.retryAfterSeconds} seconds.</Typography>
      )}
      <IctRequestId requestId={info.requestId} />
    </Alert>
  );
}

interface QueryLike {
  isLoading: boolean;
  error: unknown;
  refetch: () => unknown;
}

/**
 * Chooses the state for a read: loading skeleton, denied (disabled or missing
 * capability, by error code), error with retry and request id, empty, or the
 * content. A failed read is never rendered as an empty list (INV-TRUTH-001).
 */
export function IctQueryState({ query, label, isEmpty, emptyTitle, emptyMessage, children }: {
  query: QueryLike;
  label: string;
  isEmpty: boolean;
  emptyTitle: string;
  emptyMessage?: string;
  children: ReactNode;
}) {
  if (query.isLoading) return <IctSkeleton label={label} />;
  if (query.error) {
    return <IctErrorAlert info={classifyIctError(query.error)} onRetry={() => void query.refetch()} />;
  }
  if (isEmpty) return <IctEmpty title={emptyTitle} message={emptyMessage} />;
  return <>{children}</>;
}

/** Cursor pagination control: loads the next server page; no total is invented. */
export function IctLoadMore({ hasNextPage, isFetchingNextPage, fetchNextPage, label }: {
  hasNextPage: boolean | undefined;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  label: string;
}) {
  if (!hasNextPage) return null;
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
      <Button variant="outlined" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage} sx={ICT_TARGET_SX}>
        {isFetchingNextPage ? `Loading more ${label}` : `Show more ${label}`}
      </Button>
    </Box>
  );
}
