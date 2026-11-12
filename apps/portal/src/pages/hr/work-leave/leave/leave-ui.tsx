/**
 * Shared presentation for feature 43 leave screens: status chips (text plus
 * icon), state alerts and the copy for each coded refusal (FR-011, FR-012,
 * US-43.7). No component here talks to the network.
 */
import { Alert, AlertTitle, Button, Chip } from '@mui/material';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RuleIcon from '@mui/icons-material/Rule';
import CancelIcon from '@mui/icons-material/Cancel';
import DoNotDisturbOnIcon from '@mui/icons-material/DoNotDisturbOn';
import GavelIcon from '@mui/icons-material/Gavel';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import type { ReactElement } from 'react';
import type { LeaveErrorKind } from '@/lib/api/work-leave/leave';

/** 48 px minimum target for every interactive control (WCAG 2.2 AA, spec). */
export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

type ChipColor = 'default' | 'info' | 'success' | 'warning' | 'error';

const STATE_META: Record<string, { label: string; color: ChipColor; icon: ReactElement }> = {
  REQUESTED: { label: 'Requested', color: 'info', icon: <HourglassEmptyIcon /> },
  APPROVED: { label: 'Approved', color: 'success', icon: <CheckCircleIcon /> },
  PARTLY_APPROVED: { label: 'Partly approved', color: 'warning', icon: <RuleIcon /> },
  REJECTED: { label: 'Rejected', color: 'error', icon: <CancelIcon /> },
  CANCELLED: { label: 'Cancelled', color: 'default', icon: <DoNotDisturbOnIcon /> },
  APPEALED: { label: 'Appealed', color: 'info', icon: <GavelIcon /> },
};

export function leaveStateLabel(state: string): string {
  return STATE_META[state]?.label ?? 'Status unknown';
}

/** Status is always text plus icon, never colour alone. */
export function LeaveStatusChip({ state }: { state: string }) {
  const meta = STATE_META[state] ?? { label: 'Status unknown', color: 'default' as ChipColor, icon: <HelpOutlineIcon /> };
  return <Chip size="medium" icon={meta.icon} label={meta.label} color={meta.color} variant="outlined" />;
}

/** Plain-language copy for each coded refusal. */
export const LEAVE_ERROR_COPY: Record<LeaveErrorKind, string> = {
  disabled: 'Leave requests are not switched on for your school yet. Nothing was sent.',
  denied: 'You do not have permission for this leave action.',
  not_found: 'This leave request was not found. It may have been removed or is outside your school.',
  stale: 'This request changed since you opened it. Refresh to see the latest version, then try again.',
  insufficient_balance: 'There is not enough leave balance for this. The balance below has been refreshed.',
  conflict_of_interest:
    'You cannot decide this request because of a recorded conflict of interest. Another approver must decide it.',
  already_decided: 'This request already has a decision. Refresh to see it.',
  state_invalid: 'This action is not possible for the request as it stands now. Refresh to see its status.',
  policy_missing:
    'Your school has not published a leave policy for these dates, so leave cannot be requested yet.',
  invalid: 'Some details are not valid. Check the dates, leave type and evidence, then try again.',
  rate_limited: 'Too many attempts in a short time. Wait a moment, then try again.',
  indeterminate:
    'We could not confirm whether this was saved. Check the status below, or try again: a retry will not create a second record.',
  error: 'Something went wrong on our side. Nothing new was confirmed. Try again.',
};

/** Shown whenever the leave service is disabled or unavailable (FR-012, US-43.7). */
export const EMERGENCY_PROCEDURE_COPY =
  'If you need emergency leave while this service is unavailable, use your school’s paper emergency leave procedure. HR records it here once, later.';

export function DisabledOrDeniedState({ kind, title }: { kind: 'disabled' | 'denied'; title: string }) {
  return (
    <Alert severity={kind === 'disabled' ? 'info' : 'warning'} role="status">
      <AlertTitle>{title}</AlertTitle>
      {LEAVE_ERROR_COPY[kind]} {EMERGENCY_PROCEDURE_COPY}
    </Alert>
  );
}

export function OfflineState() {
  return (
    <Alert severity="warning" role="status">
      <AlertTitle>You are offline</AlertTitle>
      Leave needs a connection. Nothing is saved on this device. {EMERGENCY_PROCEDURE_COPY}
    </Alert>
  );
}

export function LoadErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" onClick={onRetry} sx={TARGET_SX}>
          Try again
        </Button>
      }
    >
      <AlertTitle>Leave could not be loaded</AlertTitle>
      This is an error, not an empty list. {EMERGENCY_PROCEDURE_COPY}
    </Alert>
  );
}

/** Show an ISO date (YYYY-MM-DD or a timestamp) as its calendar day, no timezone shift. */
export function dayOf(value: string): string {
  return typeof value === 'string' ? value.slice(0, 10) : '';
}
