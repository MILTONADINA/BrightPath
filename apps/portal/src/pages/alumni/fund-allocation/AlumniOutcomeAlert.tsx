// Status text plus icon for every feature-48 mutation outcome. The alert takes
// focus when it appears so keyboard and screen-reader users land on the result
// (focus restoration); colour is never the only signal.

import { useEffect, useRef, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import BlockIcon from '@mui/icons-material/Block';
import type { AlumniOecOutcome } from '@/lib/api/alumni-onboarding';

export const TOUCH_TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

type Severity = 'success' | 'info' | 'warning' | 'error';

interface Copy {
  severity: Severity;
  icon: ReactNode;
  title: string;
  body: string;
}

const GENERIC: Record<AlumniOecOutcome['kind'], Copy> = {
  disabled: { severity: 'info', icon: <BlockIcon />, title: 'Not available', body: 'This action is not available in this release.' },
  unavailable: { severity: 'warning', icon: <WarningAmberIcon />, title: 'Temporarily unavailable', body: 'The release authority could not be reached. Nothing was saved. Try again later.' },
  forbidden: { severity: 'info', icon: <BlockIcon />, title: 'Not available to you', body: 'Your account cannot perform this action. Nothing was saved.' },
  not_found: { severity: 'error', icon: <ErrorOutlineIcon />, title: 'Not found', body: 'The record was not found in your school. Nothing was saved.' },
  conflict: { severity: 'warning', icon: <WarningAmberIcon />, title: 'Changed by someone else', body: 'The server state changed before your request. Nothing was saved.' },
  rejected: { severity: 'error', icon: <ErrorOutlineIcon />, title: 'Refused', body: 'The server refused this request. Nothing was saved.' },
  expired: { severity: 'warning', icon: <WarningAmberIcon />, title: 'Expired', body: 'This invitation can no longer be used. Ask the school to send a new one.' },
  rate_limited: { severity: 'warning', icon: <WarningAmberIcon />, title: 'Too many attempts', body: 'Please wait before trying again. Nothing was saved.' },
  invalid: { severity: 'error', icon: <ErrorOutlineIcon />, title: 'Check the details', body: 'Some details were not accepted. Nothing was saved.' },
  offline: { severity: 'warning', icon: <CloudOffIcon />, title: 'You are offline', body: 'This action needs a connection. Nothing was sent and nothing was saved on this device.' },
  indeterminate: { severity: 'warning', icon: <HelpOutlineIcon />, title: 'Outcome unknown', body: 'We could not confirm whether this was saved. Check its status before doing anything else; do not submit it again.' },
  error: { severity: 'error', icon: <ErrorOutlineIcon />, title: 'Something went wrong', body: 'The request failed. Nothing is known to have been saved.' },
};

export interface AlumniOutcomeAlertProps {
  outcome: AlumniOecOutcome;
  /** Per-code body overrides, e.g. FINANCE.FUND.MISMATCH. */
  codeMessages?: Record<string, string>;
  onReconcile?: () => void;
  reconciling?: boolean;
  children?: ReactNode;
}

export function AlumniOutcomeAlert({
  outcome,
  codeMessages = {},
  onReconcile,
  reconciling = false,
  children,
}: AlumniOutcomeAlertProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [outcome]);
  const copy = GENERIC[outcome.kind];
  const code = 'code' in outcome ? outcome.code : null;
  const body = (code && codeMessages[code]) || copy.body;
  const wait =
    outcome.kind === 'rate_limited' && outcome.retryAfterSeconds !== null
      ? ` Try again in ${outcome.retryAfterSeconds} seconds.`
      : '';
  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      severity={copy.severity}
      icon={copy.icon}
      role={copy.severity === 'error' ? 'alert' : 'status'}
      sx={{ '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main' } }}
    >
      <AlertTitle>{copy.title}</AlertTitle>
      {body}
      {wait}
      {children ? <Box sx={{ mt: 1 }}>{children}</Box> : null}
      {outcome.kind === 'indeterminate' && onReconcile ? (
        <Box sx={{ mt: 1 }}>
          <Button variant="outlined" onClick={onReconcile} disabled={reconciling} sx={TOUCH_TARGET_SX}>
            {reconciling ? 'Checking status…' : 'Check status'}
          </Button>
        </Box>
      ) : null}
    </Alert>
  );
}

export function AlumniSuccessAlert({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <Alert ref={ref} tabIndex={-1} severity="success" icon={<CheckCircleOutlineIcon />} role="status">
      <AlertTitle>{title}</AlertTitle>
      {children}
    </Alert>
  );
}
