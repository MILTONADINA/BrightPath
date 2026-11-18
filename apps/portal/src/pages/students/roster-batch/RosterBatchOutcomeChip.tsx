/**
 * Outcome chip: text label + icon, never colour alone (WCAG 2.2 AA, spec
 * "outcome status never conveyed by colour alone").
 */
import Chip from '@mui/material/Chip';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import type { ReactElement } from 'react';
import type { LearnerBatchOutcome } from '@/lib/api/learner-batches';
import type { RosterBatchStringKey, RosterBatchT } from './roster-batch.strings';

type ChipColor = 'success' | 'error' | 'warning' | 'info' | 'default';

interface OutcomePresentation {
  label: RosterBatchStringKey;
  icon: ReactElement;
  color: ChipColor;
}

export function outcomePresentation(outcome: LearnerBatchOutcome, ready: boolean): OutcomePresentation {
  switch (outcome) {
    case 'committed':
      return { label: 'outcomeCommitted', icon: <CheckCircleOutlined />, color: 'success' };
    case 'rejected':
      return { label: 'outcomeRejected', icon: <BlockOutlined />, color: 'error' };
    case 'conflicted':
      return { label: 'outcomeConflicted', icon: <SyncProblemOutlined />, color: 'warning' };
    case 'indeterminate':
      return { label: 'outcomeIndeterminate', icon: <HelpOutlineOutlined />, color: 'warning' };
    case 'skipped_duplicate':
      return { label: 'outcomeSkipped', icon: <ContentCopyOutlined />, color: 'default' };
    case 'pending':
    default:
      return ready
        ? { label: 'outcomeReady', icon: <TaskAltOutlined />, color: 'info' }
        : { label: 'outcomePending', icon: <HourglassEmptyOutlined />, color: 'default' };
  }
}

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
