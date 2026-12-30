import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DoNotDisturbOnOutlinedIcon from '@mui/icons-material/DoNotDisturbOnOutlined';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import FindInPageOutlinedIcon from '@mui/icons-material/FindInPageOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import RuleIcon from '@mui/icons-material/Rule';
import type { StatusSpec } from './AdmissionStates';

export const CASE_STATUS: Record<string, StatusSpec> = {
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

export function caseStatusLabel(value: string): string {
  return CASE_STATUS[value]?.label ?? value;
}
