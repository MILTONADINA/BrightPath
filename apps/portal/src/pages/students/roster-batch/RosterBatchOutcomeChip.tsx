/**
 * Outcome chip: text label + icon, never colour alone (WCAG 2.2 AA, spec
 * "outcome status never conveyed by colour alone").
 */
import Chip from '@mui/material/Chip';
import type { LearnerBatchOutcome } from '@/lib/api/learner-batches';
import type { RosterBatchT } from './roster-batch.strings';
import { outcomePresentation } from './RosterBatchOutcomeChip.helpers';

interface Props {
  outcome: LearnerBatchOutcome;
  /** Batch is validated but not yet committing: a pending item is "Ready". */
  ready: boolean;
  t: RosterBatchT;
}

export function RosterBatchOutcomeChip({ outcome, ready, t }: Props) {
  const p = outcomePresentation(outcome, ready);
  return (
    <Chip
      size="small"
      variant="outlined"
      color={p.color}
      icon={p.icon}
      label={t(p.label)}
      sx={{ fontWeight: 600, maxInlineSize: '100%' }}
    />
  );
}
