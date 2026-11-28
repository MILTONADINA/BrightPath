import { type ReactElement } from 'react';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HowToRegOutlinedIcon from '@mui/icons-material/HowToRegOutlined';
import { type VisitorEntryState } from '@/hooks/useSecurityOperations';
import { SECURITY_OPS_UI_COPY } from './security-ops-shared';

export const STATE_LABEL: Record<VisitorEntryState, { text: string; icon: ReactElement }> = {
  on_site: { text: 'Recorded on site', icon: <HowToRegOutlinedIcon fontSize="small" /> },
  departed: { text: 'Departure recorded', icon: <DirectionsWalkIcon fontSize="small" /> },
  expired_not_confirmed_departed: {
    text: SECURITY_OPS_UI_COPY.visitorExpired,
    icon: <HelpOutlineIcon fontSize="small" />,
  },
};

export function visitorStateLabel(state: VisitorEntryState): string {
  return STATE_LABEL[state]?.text ?? SECURITY_OPS_UI_COPY.visitorExpired;
}
