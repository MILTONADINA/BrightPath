/**
 * Status text plus icon for one event-operation attempt. Focus moves to the
 * outcome when it changes so keyboard and screen-reader users hear it
 * (WCAG 2.2 AA; status is never colour-only). Disabled operations render as
 * neutral information, never as an error.
 */
import { useEffect, useRef, type ReactNode } from 'react';

import Alert, { type AlertColor } from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SyncProblemIcon from '@mui/icons-material/SyncProblem';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CircularProgress from '@mui/material/CircularProgress';

import type { AlumniEventOpsError, AlumniEventOpsErrorKind } from '@/lib/api/alumni-event-ops';
import type { OpsState } from './useOpsAction';

const UNPROCESSABLE_TEXT: Record<string, string> = {
  'ALUMNI.EVENT.EVIDENCE_REQUIRED': 'Check-in evidence is required. Registration alone cannot decide attendance.',
  'ALUMNI.EVENT.PUBLICATION_INVALID': 'This event version cannot be published as configured. Nothing was published.',
  'ALUMNI.PROVIDER.UNADMITTED': 'No approved delivery provider is available. Nothing was sent.',
  'ALUMNI.FIELD.NOT_PERMITTED': 'This content or field is not approved. Nothing was changed.',
};

const KIND_TEXT: Record<AlumniEventOpsErrorKind, string> = {
  disabled: 'This action is not enabled in this release.',
  denied: 'You do not have permission for this action. Nothing was changed.',
  not_found: 'Not found in your school. Nothing was changed.',
  conflict: 'Someone changed this first. Nothing was saved. Review the versions below before deciding again.',
  intent_reused: 'This request was already used for a different change. Start a new action.',
  consent_missing:
    'The required consent or grant is missing or was withdrawn. Nothing was published, collected or sent.',
  unprocessable: 'The request could not be applied. Nothing was changed.',
  validation: 'Some values were not accepted. Check the form and try again.',
  rate_limited: 'Too many requests. Wait a moment, then try again.',
  unauthenticated: 'Your session has ended. Sign in again.',
  offline: 'You are offline. Nothing was sent or saved. Try again when you are connected.',
  indeterminate:
    'We could not confirm the outcome. It may already be recorded. Use "Check outcome" to resend the same request; do not start a new one.',
  unknown: 'The request failed.',
};

function severityOf(kind: AlumniEventOpsErrorKind): AlertColor {
  if (kind === 'disabled') return 'info';
  if (kind === 'validation' || kind === 'unauthenticated' || kind === 'unknown') return 'error';
  return 'warning';
}

function iconOf(kind: AlumniEventOpsErrorKind): ReactNode {
  switch (kind) {
    case 'disabled': return <InfoOutlinedIcon fontSize="inherit" />;
    case 'denied': return <LockOutlinedIcon fontSize="inherit" />;
    case 'offline': return <CloudOffIcon fontSize="inherit" />;
    case 'indeterminate': return <HelpOutlineIcon fontSize="inherit" />;
    case 'conflict': return <SyncProblemIcon fontSize="inherit" />;
    case 'validation': case 'unknown': case 'unauthenticated': return <ErrorOutlineIcon fontSize="inherit" />;
    default: return <WarningAmberIcon fontSize="inherit" />;
  }
}

export function opsErrorText(error: AlumniEventOpsError): string {
  if (error.kind === 'unprocessable' && error.code && UNPROCESSABLE_TEXT[error.code]) {
    return UNPROCESSABLE_TEXT[error.code];
  }
  if (error.kind === 'unknown' && error.code) return `${KIND_TEXT.unknown} (${error.code})`;
  return KIND_TEXT[error.kind];
}

interface OpsOutcomeProps<T> {
  state: OpsState<T>;
  label: string;
  renderSuccess: (result: T) => ReactNode;
  onReconcile?: () => void;
  conflictDetail?: ReactNode;
  /** Tone of a 2xx result that is not a settled success (e.g. delivery PENDING/FAILED). */
  successTone?: (result: T) => AlertColor;
}

export function OpsOutcome<T>({ state, label, renderSuccess, onReconcile, conflictDetail, successTone }: OpsOutcomeProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.phase === 'done' || state.phase === 'failed') ref.current?.focus();
  }, [state]);

  if (state.phase === 'idle') return null;
  if (state.phase === 'pending') {
    return (
      <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
        <CircularProgress size={20} aria-hidden="true" />
        <span>{label}: sending…</span>
      </Box>
    );
  }
  if (state.phase === 'done') {
    const tone = successTone?.(state.result) ?? 'success';
    return (
      <Alert
        ref={ref}
        tabIndex={-1}
        role="status"
        severity={tone}
        icon={tone === 'success' ? <CheckCircleOutlineIcon fontSize="inherit" /> : <WarningAmberIcon fontSize="inherit" />}
        sx={{ my: 1 }}
      >
        <strong>{label}: {tone === 'success' ? 'recorded.' : 'needs attention.'}</strong>
        <Box sx={{ mt: 0.5 }}>{renderSuccess(state.result)}</Box>
      </Alert>
    );
  }
  const { error } = state;
  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      role={error.kind === 'disabled' ? 'status' : 'alert'}
      severity={severityOf(error.kind)}
      icon={iconOf(error.kind)}
      sx={{ my: 1 }}
      action={
        error.kind === 'indeterminate' && onReconcile ? (
          <Button color="inherit" onClick={onReconcile} sx={{ minHeight: 48 }}>
            Check outcome
          </Button>
        ) : undefined
      }
    >
      <strong>{label}:</strong> {opsErrorText(error)}
      {error.kind === 'conflict' && conflictDetail ? <Box sx={{ mt: 0.5 }}>{conflictDetail}</Box> : null}
    </Alert>
  );
}
