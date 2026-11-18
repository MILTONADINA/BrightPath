import type { ReactElement } from 'react';
import Chip from '@mui/material/Chip';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import {
  INVITATION_ACTION_COPY,
  type InvitationDisplayStatus,
} from './invitation-actions-model';

const ICONS: Record<InvitationDisplayStatus, ReactElement> = {
  pending: <HourglassEmptyIcon aria-hidden="true" />,
  accepted: <CheckCircleIcon aria-hidden="true" />,
  revoked: <BlockIcon aria-hidden="true" />,
  expired: <EventBusyIcon aria-hidden="true" />,
};

const COLORS: Record<InvitationDisplayStatus, 'default' | 'info' | 'success' | 'warning'> = {
  pending: 'info',
  accepted: 'success',
  revoked: 'default',
  expired: 'warning',
};

/** Status chip: text label + icon, never colour alone (WCAG 2.2 AA). */
export function InvitationStatusChip({ status }: { status: InvitationDisplayStatus }) {
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={ICONS[status]}
      label={INVITATION_ACTION_COPY.status[status]}
      color={COLORS[status]}
      data-status={status}
      sx={{ fontWeight: 500 }}
    />
  );
}
