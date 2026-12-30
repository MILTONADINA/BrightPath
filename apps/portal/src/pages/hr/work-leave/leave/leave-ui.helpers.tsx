import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RuleIcon from '@mui/icons-material/Rule';
import CancelIcon from '@mui/icons-material/Cancel';
import DoNotDisturbOnIcon from '@mui/icons-material/DoNotDisturbOn';
import GavelIcon from '@mui/icons-material/Gavel';
import type { ReactElement } from 'react';
import type { LeaveErrorKind } from '@/lib/api/work-leave/leave';
import type { ChipColor } from './leave-ui';

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

export const STATE_META: Record<string, { label: string; color: ChipColor; icon: ReactElement }> = {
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

/** Show an ISO date (YYYY-MM-DD or a timestamp) as its calendar day, no timezone shift. */
export function dayOf(value: string): string {
  return typeof value === 'string' ? value.slice(0, 10) : '';
}
