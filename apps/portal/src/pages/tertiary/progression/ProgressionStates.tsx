/**
 * Shared presentation pieces for the progression lane: text + icon status
 * chips (never colour alone) and the loading / empty / error / denied states.
 * Labels describe recorded decisions only; nothing is derived from a GPA.
 */
import type { ReactElement } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import GavelIcon from '@mui/icons-material/Gavel';
import HistoryIcon from '@mui/icons-material/History';
import LockIcon from '@mui/icons-material/Lock';
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutline';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';

type ChipColor = 'default' | 'info' | 'warning' | 'error' | 'success';

interface StatusSpec {
  label: string;
  icon: ReactElement;
  color: ChipColor;
}

const KIND: Record<string, StatusSpec> = {
  STANDING: { label: 'Standing decision', icon: <GavelIcon />, color: 'info' },
  PROBATION: { label: 'Probation decision', icon: <ReportProblemOutlinedIcon />, color: 'warning' },
  DISCONTINUATION: { label: 'Discontinuation decision', icon: <BlockIcon />, color: 'error' },
};

const APPEAL: Record<string, StatusSpec> = {
  WINDOW_OPEN: { label: 'Appeal window open', icon: <ScheduleIcon />, color: 'info' },
  WINDOW_CLOSED: { label: 'Appeal window closed', icon: <EventBusyIcon />, color: 'default' },
};

const LINEAGE: Record<string, StatusSpec> = {
  CURRENT: { label: 'Current version', icon: <CheckCircleOutlineIcon />, color: 'success' },
  SUPERSEDED: { label: 'Superseded by correction', icon: <HistoryIcon />, color: 'default' },
};

const DEFERRAL: Record<string, StatusSpec> = {
  DEFERRED: { label: 'Deferred', icon: <PauseCircleOutlineIcon />, color: 'warning' },
  REINSTATED: { label: 'Reinstated', icon: <HistoryIcon />, color: 'default' },
  REINSTATEMENT: { label: 'Reinstatement', icon: <PlayCircleOutlineIcon />, color: 'success' },
  REFUSED: { label: 'Deferral refused', icon: <BlockIcon />, color: 'default' },
};

export type StatusFamily = 'kind' | 'appeal' | 'lineage' | 'deferral';

const FAMILIES: Record<StatusFamily, Record<string, StatusSpec>> = {
  kind: KIND,
  appeal: APPEAL,
  lineage: LINEAGE,
  deferral: DEFERRAL,
};

/** Status chip: visible text and icon always carry the meaning, colour only reinforces it. */
export function StatusChip({ family, value }: { family: StatusFamily; value: string }) {
  const spec = FAMILIES[family][value] ?? {
    label: value,
    icon: <GavelIcon />,
    color: 'default' as ChipColor,
  };
  return (
    <Chip
      size="small"
      variant="outlined"
      color={spec.color}
      icon={spec.icon}
      label={spec.label}
      sx={{ fontWeight: 500 }}
    />
  );
}

export function LoadingRows({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ py: 1 }}>
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} variant="rectangular" height={36} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Box role="status" sx={{ py: 4, textAlign: 'center' }}>
      <Typography color="text.secondary">{message}</Typography>
    </Box>
  );
}

export function RetryError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {message}
    </Alert>
  );
}

export function DeniedState({ message }: { message: string }) {
  return (
    <Alert severity="info" icon={<LockIcon />} role="status">
      {message}
    </Alert>
  );
}

/** Calendar date as recorded (school-local); no timezone shifting. */
export function formatDay(value: string | null): string {
  return value ?? 'Not set';
}

/** Instant shown in the viewer's locale with its date and time. */
export function formatInstant(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
