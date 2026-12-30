import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import type { ReactElement } from 'react';
import type { LearnerBatchOutcome } from '@/lib/api/learner-batches';
import type { RosterBatchStringKey } from './roster-batch.strings';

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
