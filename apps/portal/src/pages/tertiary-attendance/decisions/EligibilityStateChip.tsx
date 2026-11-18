/**
 * Renders a backend eligibility state as text plus icon. The portal never
 * derives a state: it only labels the one the backend returned.
 */
import Chip from '@mui/material/Chip';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HighlightOff from '@mui/icons-material/HighlightOff';
import HourglassEmpty from '@mui/icons-material/HourglassEmpty';
import ManageSearch from '@mui/icons-material/ManageSearch';
import Gavel from '@mui/icons-material/Gavel';
import SwapHoriz from '@mui/icons-material/SwapHoriz';
import HelpOutline from '@mui/icons-material/HelpOutline';
import type { ReactElement } from 'react';
import type {
  TertiaryEligibilityState,
  TertiaryExamEligibilitySource,
} from '@/lib/api/tertiary-attendance-decisions-api';

type ChipColor = 'success' | 'error' | 'warning' | 'info' | 'secondary' | 'default';

export const ELIGIBILITY_STATE_DISPLAY: Record<
  TertiaryEligibilityState,
  { label: string; description: string; color: ChipColor; icon: ReactElement }
> = {
  ELIGIBLE: {
    label: 'Eligible',
    description: 'A recorded decision allows registration on the attendance dimension.',
    color: 'success',
    icon: <CheckCircleOutline />,
  },
  INELIGIBLE: {
    label: 'Ineligible',
    description: 'A recorded, reasoned decision does not allow registration on the attendance dimension.',
    color: 'error',
    icon: <HighlightOff />,
  },
  PENDING: {
    label: 'Pending',
    description: 'Attendance evidence or a decision is still pending.',
    color: 'warning',
    icon: <HourglassEmpty />,
  },
  UNDER_REVIEW: {
    label: 'Under review',
    description: 'The decision is being reviewed.',
    color: 'info',
    icon: <ManageSearch />,
  },
  APPEALED: {
    label: 'Appealed',
    description: 'An appeal is open. The outcome is not final until the appeal is decided.',
    color: 'secondary',
    icon: <Gavel />,
  },
  OVERRIDDEN: {
    label: 'Overridden',
    description: 'An authorised override with a reason and expiry applies.',
    color: 'info',
    icon: <SwapHoriz />,
  },
};

export const ELIGIBILITY_SOURCE_TEXT: Record<TertiaryExamEligibilitySource, string> = {
  decision: 'From a recorded eligibility decision.',
  not_required: 'This programme does not require attendance for exam registration.',
  policy_missing: 'No approved eligibility rule applies, so attendance creates no bar.',
  no_decision: 'No eligibility decision has been recorded yet.',
  exception: 'An approved academic exception applies.',
};

export function EligibilityStateChip({ state }: { state: string }) {
  const display = ELIGIBILITY_STATE_DISPLAY[state as TertiaryEligibilityState];
  if (!display) {
    return <Chip icon={<HelpOutline />} label={`Unknown state (${state})`} variant="outlined" />;
  }
  return (
    <Chip
      icon={display.icon}
      label={display.label}
      color={display.color}
      variant="outlined"
      data-testid={`eligibility-state-${state}`}
    />
  );
}
