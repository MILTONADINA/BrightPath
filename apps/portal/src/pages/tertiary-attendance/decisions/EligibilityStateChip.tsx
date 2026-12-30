/**
 * Renders a backend eligibility state as text plus icon. The portal never
 * derives a state: it only labels the one the backend returned.
 */
import Chip from '@mui/material/Chip';
import HelpOutline from '@mui/icons-material/HelpOutline';
import type {
  TertiaryEligibilityState,
} from '@/lib/api/tertiary-attendance-decisions-api';
import { ELIGIBILITY_STATE_DISPLAY } from './EligibilityStateChip.helpers';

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
