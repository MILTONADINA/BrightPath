/**
 * Text status chips (never colour-only) for one grade version. Every state
 * short of publication carries a "Pending, not published" chip (spec Screen
 * Requirements, AssessmentDetail).
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import { isPendingNotPublished, stateLabel } from './review-eligibility';

export function ReviewStatusChips({ state }: { state: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <Chip size="small" label={stateLabel(state)} variant="outlined" data-testid="grade-state-chip" />
      {isPendingNotPublished(state) && (
        <Chip
          size="small"
          color="warning"
          label="Pending, not published"
          data-testid="pending-not-published-chip"
        />
      )}
    </Box>
  );
}
