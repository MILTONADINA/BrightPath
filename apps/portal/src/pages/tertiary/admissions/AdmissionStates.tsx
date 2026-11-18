/**
 * Shared presentation pieces of the admissions lane: text + icon status chips
 * (never colour alone) and the loading / empty / error / denied states.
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
import DoNotDisturbOnOutlinedIcon from '@mui/icons-material/DoNotDisturbOnOutlined';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import FindInPageOutlinedIcon from '@mui/icons-material/FindInPageOutlined';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import LockIcon from '@mui/icons-material/Lock';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import RuleIcon from '@mui/icons-material/Rule';

type ChipColor = 'default' | 'info' | 'warning' | 'error' | 'success';

interface StatusSpec {
  label: string;
  icon: ReactElement;
  color: ChipColor;
}

const CASE_STATUS: Record<string, StatusSpec> = {
  SUBMITTED: { label: 'Submitted', icon: <InboxOutlinedIcon />, color: 'default' },
  UNDER_REVIEW: { label: 'Under review', icon: <FindInPageOutlinedIcon />, color: 'info' },
  EVIDENCE_REQUESTED: { label: 'Evidence requested', icon: <RuleIcon />, color: 'warning' },
  OFFERED: { label: 'Offered', icon: <LocalOfferOutlinedIcon />, color: 'info' },
  WAITLISTED: { label: 'Waitlisted', icon: <PlaylistAddCheckIcon />, color: 'warning' },
  REFUSED: { label: 'Refused', icon: <BlockIcon />, color: 'default' },
  OFFER_ACCEPTED: { label: 'Offer accepted', icon: <CheckCircleOutlineIcon />, color: 'success' },
  OFFER_DECLINED: {
    label: 'Offer declined',
    icon: <DoNotDisturbOnOutlinedIcon />,
    color: 'default',
  },
  EXPIRED: { label: 'Offer expired', icon: <EventBusyIcon />, color: 'default' },
};

const WAITLIST_STATE: Record<string, StatusSpec> = {
  WAITING: { label: 'Waiting', icon: <HourglassEmptyIcon />, color: 'info' },
  OFFERED: { label: 'Offer issued', icon: <LocalOfferOutlinedIcon />, color: 'info' },
  WITHDRAWN: { label: 'Withdrawn', icon: <DoNotDisturbOnOutlinedIcon />, color: 'default' },
  CURRENT: { label: 'Current offer', icon: <LocalOfferOutlinedIcon />, color: 'info' },
  ACCEPTED: { label: 'Accepted', icon: <CheckCircleOutlineIcon />, color: 'success' },
  DECLINED: { label: 'Declined', icon: <DoNotDisturbOnOutlinedIcon />, color: 'default' },
  EXPIRED: { label: 'Expired', icon: <EventBusyIcon />, color: 'default' },
};

export type StatusFamily = 'case' | 'waitlist';

const FAMILIES: Record<StatusFamily, Record<string, StatusSpec>> = {
  case: CASE_STATUS,
  waitlist: WAITLIST_STATE,
};

export function caseStatusLabel(value: string): string {
  return CASE_STATUS[value]?.label ?? value;
}

/** Status chip: visible text and icon always carry the meaning; colour only reinforces it. */
export function AdmissionStatusChip({ family, value }: { family: StatusFamily; value: string }) {
  const spec = FAMILIES[family][value] ?? {
    label: value,
    icon: <InboxOutlinedIcon />,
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

/** Conflict badge: text + icon, shown only to the conflicted caller. */
export function ConflictBadge() {
  return (
    <Chip
      size="small"
      variant="outlined"
      color="warning"
      icon={<ReportProblemOutlinedIcon />}
      label="Conflict of interest"
      sx={{ fontWeight: 500 }}
    />
  );
}

export function LoadingRows({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ py: 1 }}>
      {[0, 1, 2, 3].map((row) => (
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
