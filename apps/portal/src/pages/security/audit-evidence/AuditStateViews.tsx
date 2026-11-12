import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type {
  AuditEvidenceError,
  AuditEvidenceErrorKind,
  AuditVerification,
} from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { describeVerification } from './audit-verification-text';

const S = AUDIT_EVIDENCE_COPY.states;

export function AuditLoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Box role="status" aria-label={S.loading} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={40} />
      ))}
    </Box>
  );
}

export function AuditEmptyState() {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
      <Typography>{S.empty}</Typography>
    </Paper>
  );
}

/** Identity-opaque denial: no counts, names or hint of existence. */
export function AuditDeniedView() {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }} role="alert">
      <Typography>{S.denied}</Typography>
    </Paper>
  );
}

/** Neutral state for an operation the active release profile does not admit. */
export function AuditUnavailableView() {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }} role="status">
      <Typography sx={{ fontWeight: 600 }}>{S.unavailable}</Typography>
      <Typography sx={{ color: 'text.secondary', mt: 1 }}>{S.unavailableDetail}</Typography>
    </Paper>
  );
}

/** Verification sentence (text status, not colour) plus the machine class code. */
export function AuditVerificationLine({ result }: { result: AuditVerification }) {
  const { sentence, breakClass } = describeVerification(result);
  return (
    <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', gap: 1, alignItems: 'baseline' }}>
      <Box component="span" sx={{ fontWeight: 600 }}>
        {sentence}
      </Box>
      {breakClass ? (
        <Box component="code" sx={{ fontFamily: 'monospace' }}>
          {breakClass}
        </Box>
      ) : null}
    </Box>
  );
}

export function AuditOfflineBanner() {
  return (
    <Alert severity="warning" role="status">
      {S.offline}
    </Alert>
  );
}

const KIND_TEXT: Partial<Record<AuditEvidenceErrorKind, string>> = {
  'rate-limited': S.rateLimited,
  'checkpoint-unavailable': S.checkpointUnavailable,
  expired: S.expired,
  'not-found': S.notFound,
  validation: S.validation,
  'intent-conflict': S.intentConflict,
  'integrity-break': S.integrityBreak,
};

/** Kinds that replace the whole panel instead of showing an inline alert. */
export function isTerminalAuditError(error: AuditEvidenceError | null): boolean {
  return error?.kind === 'release-disabled' || error?.kind === 'denied';
}

/**
 * Renders a classified backend error. Denied and release-disabled answers
 * become their neutral full views; everything else is an Alert carrying the
 * correlation id when the backend supplied one.
 */
export function AuditErrorView({
  error,
  onRetry,
  overrides,
}: {
  error: AuditEvidenceError;
  onRetry?: () => void;
  overrides?: Partial<Record<AuditEvidenceErrorKind, string>>;
}) {
  if (error.kind === 'release-disabled') return <AuditUnavailableView />;
  if (error.kind === 'denied') return <AuditDeniedView />;
  const body = overrides?.[error.kind] ?? KIND_TEXT[error.kind] ?? S.errorBody;
  return (
    <Alert
      severity="error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            {S.retry}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{S.errorTitle}</AlertTitle>
      {body}
      {error.correlationId ? (
        <Typography variant="body2" sx={{ mt: 1, fontFamily: 'monospace' }}>
          {S.correlation(error.correlationId)}
        </Typography>
      ) : null}
    </Alert>
  );
}
