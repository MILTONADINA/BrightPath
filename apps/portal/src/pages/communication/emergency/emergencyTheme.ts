/**
 * features/feature-09 US-09.3. Distinct emergency visual identity, built from
 * the shared MUI theme tokens (error palette) rather than new colours, so
 * contrast stays within the theme's checked pairs.
 */

import type { SxProps, Theme } from '@mui/material/styles';

export const EMERGENCY_BAND: SxProps<Theme> = {
  bgcolor: 'error.dark',
  color: 'error.contrastText',
  px: { xs: 2, md: 3 },
  py: 2,
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  borderBottom: 4,
  borderColor: 'warning.main',
};

export const EMERGENCY_PANEL: SxProps<Theme> = {
  border: 2,
  borderColor: 'error.main',
  borderRadius: 1,
  p: 2,
  mb: 2,
};

export const EMERGENCY_CANCEL_COPY =
  'This alert was cancelled by an authorized person. If you need help now, use the school’s emergency contact.';

export const STATE_LABELS: Record<string, string> = {
  initiated: 'Started, waiting for a second person to confirm',
  confirmed: 'Confirmed, ready to alert',
  escalated: 'Alert sent, waiting for acknowledgement',
  acknowledged: 'Acknowledged',
  cancelled: 'Cancelled',
  closed: 'Closed',
};
