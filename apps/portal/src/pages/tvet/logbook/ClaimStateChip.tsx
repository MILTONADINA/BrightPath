/**
 * Claim-state chip with text (WCAG: state is never colour alone).
 */

import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import type { LogbookClaimState, SupervisorLogEntry } from './logbook-wire-types';
import { claimDisplay, isPendingState } from './logbook-view-helpers';

interface ClaimStateChipProps {
  state: LogbookClaimState | undefined;
  entry: Pick<SupervisorLogEntry, 'counted_supervisor_attestations' | 'verification'> | null;
  /** An open employer-outage case: pending claims stay pending and unverified. */
  employerOutage?: boolean;
}

export function ClaimStateChip({ state, entry, employerOutage = false }: ClaimStateChipProps) {
  const display = claimDisplay(state, entry);
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
      <Chip
        size="small"
        color={display.color}
        variant={display.unverified ? 'outlined' : 'filled'}
        label={display.label}
        data-testid="claim-state-chip"
      />
      {employerOutage && isPendingState(state) && (
        <Chip
          size="small"
          color="warning"
          variant="outlined"
          label="Pending: employer outage (unverified)"
          data-testid="employer-outage-chip"
        />
      )}
    </Stack>
  );
}
