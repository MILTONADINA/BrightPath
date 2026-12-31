import type { ReactNode } from 'react';
import { Alert, AlertTitle, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { SecurityManualProcedurePanel } from '@/components/security/SecurityManualProcedurePanel';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  SECURITY_OPS_UI_COPY,
  classifySecurityOpsFailure,
  isSecurityOpsReleaseUnavailable,
  securityOpsRefusalText,
} from './security-ops-shared';
import { SecuritySchoolPicker } from './SecuritySchoolPicker';

/**
 * Feature 33 page frame (FR-008, FR-009, US-33.5). The manual-procedure panel
 * is pinned on every security-ops page; whenever the browser is offline or
 * any read of this page could not reach the backend, the panel and an honest
 * banner are the ONLY content, so no cached status can read as a physical
 * completion. A denied primary read shows the neutral denied state.
 */
export interface SecurityOpsPageProps {
  title: string;
  description: string;
  /** Read errors of this page; the first is the primary read. */
  errors: unknown[];
  children: ReactNode;
}

function securityOpsBackendReachable(errors: unknown[]): boolean {
  return !errors.some((e) => e && classifySecurityOpsFailure(e) === 'unreachable');
}

export function SecurityOpsPage({ title, description, errors, children }: SecurityOpsPageProps) {
  const online = useOnlineStatus();
  const backendReachable = securityOpsBackendReachable(errors);
  const outage = !online || !backendReachable;
  const primary = errors[0];
  const denied = !outage && !!primary && classifySecurityOpsFailure(primary) === 'denied';
  return (
    <Box component="main" sx={{ maxWidth: 'lg', mx: 'auto', p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 1 }}>
        {description}
      </Typography>
      <SecurityManualProcedurePanel connectivity={online} backendReachable={backendReachable} />
      {!outage && <SecuritySchoolPicker quiet={errors.some(Boolean)} />}
      {outage ? (
        <Alert
          severity="info"
          icon={<CloudOffOutlinedIcon fontSize="inherit" />}
          data-testid="security-ops-offline-banner"
        >
          {online ? SECURITY_OPS_UI_COPY.unreachableBanner : SECURITY_OPS_UI_COPY.offlineBanner}
        </Alert>
      ) : denied ? (
        <SecurityOpsDenied error={primary} />
      ) : (
        children
      )}
    </Box>
  );
}

/** Neutral denial: no existence hint, no capability name, no record id. */
export function SecurityOpsDenied({ error }: { error?: unknown }) {
  return (
    <Alert
      severity="info"
      icon={<LockOutlinedIcon fontSize="inherit" />}
      data-testid="security-ops-denied"
      sx={{ my: 2 }}
    >
      {isSecurityOpsReleaseUnavailable(error)
        ? SECURITY_OPS_UI_COPY.releaseUnavailable
        : SECURITY_OPS_UI_COPY.denied}
    </Alert>
  );
}

export function SecurityOpsLoading({ label }: { label: string }) {
  return (
    <Stack spacing={1} aria-busy="true" aria-label={label} sx={{ my: 2 }}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} variant="rounded" height={56} />
      ))}
    </Stack>
  );
}

export function SecurityOpsEmpty({ text }: { text: string }) {
  return (
    <Typography
      color="text.secondary"
      data-testid="security-ops-empty"
      sx={{ textAlign: 'center', py: 4 }}
    >
      {text}
    </Typography>
  );
}

/** A read or save refusal with its typed next action; input stays as typed. */
export function SecurityOpsRefusal({
  error,
  onRetry,
  extra,
  title = 'Not saved',
  load = false,
}: {
  error: unknown;
  onRetry?: () => void;
  extra?: ReactNode;
  title?: string;
  /** A failed read: says so, and never that entries were kept or saved. */
  load?: boolean;
}) {
  if (!error) return null;
  const kind = classifySecurityOpsFailure(error);
  if (kind === 'denied') return <SecurityOpsDenied error={error} />;
  const retry = onRetry ? (
    <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 48 }}>
      Try again
    </Button>
  ) : undefined;
  if (load) {
    return (
      <Alert severity="error" role="alert" sx={{ my: 2 }} action={retry}>
        {SECURITY_OPS_UI_COPY.loadFailed}
      </Alert>
    );
  }
  if (kind === 'unreachable') {
    // FR-008: a save that could not reach the server pins the manual procedure.
    return (
      <Box sx={{ my: 2 }} data-testid="security-ops-save-unreachable">
        <SecurityManualProcedurePanel connectivity backendReachable={false} />
        <Alert severity="info" action={retry}>
          {SECURITY_OPS_UI_COPY.unreachableBanner} Your entries are kept.
        </Alert>
      </Box>
    );
  }
  return (
    <Alert
      severity="error"
      role="alert"
      sx={{ my: 2 }}
      action={retry}
    >
      <AlertTitle>{title}</AlertTitle>
      {securityOpsRefusalText(error)}
      {extra}
    </Alert>
  );
}

export function SecurityOpsLoadMore({
  hasMore,
  loading,
  onMore,
}: {
  hasMore: boolean;
  loading: boolean;
  onMore: () => void;
}) {
  if (!hasMore) return null;
  return (
    <Box sx={{ textAlign: 'center', my: 2 }}>
      <Button variant="outlined" onClick={onMore} disabled={loading} sx={{ minHeight: 48 }}>
        {loading ? 'Loading' : 'Load more'}
      </Button>
    </Box>
  );
}
