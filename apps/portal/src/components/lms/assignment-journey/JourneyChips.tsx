/**
 * Feature 64 status chips: text plus icon, with a screen-reader description of what the
 * state does and does not mean (e.g. delivered is not read).
 */
import type { ReactElement } from 'react';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import CheckIcon from '@mui/icons-material/Check';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import EditNoteIcon from '@mui/icons-material/EditNote';
import HistoryIcon from '@mui/icons-material/History';
import ShieldIcon from '@mui/icons-material/Shield';
import BlockIcon from '@mui/icons-material/Block';
import {
  DELIVERY_LABELS,
  FILE_LABELS,
  LATENESS_LABELS,
  RESULT_LABELS,
  type JourneyIconName,
  type JourneyLabel,
  labelFor,
} from './journeyLabels';

const ICONS: Record<JourneyIconName, ReactElement> = {
  pending: <HourglassEmptyIcon aria-hidden />,
  help: <HelpOutlineIcon aria-hidden />,
  check: <CheckIcon aria-hidden />,
  done: <DoneAllIcon aria-hidden />,
  error: <ErrorOutlineIcon aria-hidden />,
  schedule: <ScheduleIcon aria-hidden />,
  draft: <EditNoteIcon aria-hidden />,
  history: <HistoryIcon aria-hidden />,
  shield: <ShieldIcon aria-hidden />,
  block: <BlockIcon aria-hidden />,
};

const TONE_COLOR = {
  default: 'default',
  info: 'info',
  success: 'success',
  warning: 'warning',
  error: 'error',
} as const;

interface StatusChipProps { label: JourneyLabel; prefix: string; }

export function JourneyStatusChip({ label, prefix }: StatusChipProps) {
  return (
    <Tooltip title={label.description}>
      <Chip
        size="small"
        variant="outlined"
        color={TONE_COLOR[label.tone]}
        icon={ICONS[label.icon]}
        label={label.label}
        aria-label={`${prefix}: ${label.label}. ${label.description}`}
        sx={{ fontWeight: 500 }}
      />
    </Tooltip>
  );
}

export function DeliveryStateChip({ state }: { state: string | null | undefined }) {
  return <JourneyStatusChip prefix="Delivery" label={labelFor(DELIVERY_LABELS, state)} />;
}

export function ResultStateChip({ state }: { state: string | null | undefined }) {
  return <JourneyStatusChip prefix="Result" label={labelFor(RESULT_LABELS, state)} />;
}

/** Lateness is a fact separate from marks; a missing fact is shown as not recorded. */
export function LatenessChip({ lateness }: { lateness: string | null | undefined }) {
  if (!lateness) {
    return (
      <JourneyStatusChip
        prefix="Lateness"
        label={{ label: 'Not recorded', tone: 'default', icon: 'help', description: 'No lateness fact has been recorded for this submission.' }}
      />
    );
  }
  return <JourneyStatusChip prefix="Lateness" label={labelFor(LATENESS_LABELS, lateness)} />;
}

export function FileStateChip({ state, name }: { state: string | null | undefined; name?: string }) {
  const label = labelFor(FILE_LABELS, state);
  return <JourneyStatusChip prefix={name ? `File ${name}` : 'File'} label={label} />;
}

/** Learner read state, always shown apart from delivery (FR-010). */
export function ReadStateChip({ readAt }: { readAt: string | null | undefined }) {
  const read = Boolean(readAt);
  return (
    <JourneyStatusChip
      prefix="Learner read"
      label={
        read
          ? { label: 'Read by learner', tone: 'success', icon: 'done', description: 'The learner opened this result version.' }
          : readAt === undefined
            ? { label: 'Read state not available', tone: 'default', icon: 'help', description: 'The grader history does not include learner read events.' }
            : { label: 'Not read yet', tone: 'default', icon: 'pending', description: 'The learner has not opened this result version.' }
      }
    />
  );
}
