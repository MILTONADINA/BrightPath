/**
 * Feature 40 FR-002 / FR-018: a status chip that never relies on colour
 * alone. Every tone renders an icon AND a text label; the tone is a semantic
 * value resolved through the MUI v7 theme palette, never a literal hex.
 * The chip is not interactive (no target-size obligation of its own).
 */
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import Chip from '@mui/material/Chip';
import type { SxProps, Theme } from '@mui/material/styles';
import type { ReactElement } from 'react';

export type UxStatusTone = 'success' | 'warning' | 'error' | 'info' | 'pending' | 'neutral';

const ICONS: Record<UxStatusTone, ReactElement> = {
  success: <CheckCircleOutlineIcon aria-hidden="true" />,
  warning: <WarningAmberIcon aria-hidden="true" />,
  error: <ErrorOutlineIcon aria-hidden="true" />,
  info: <InfoOutlinedIcon aria-hidden="true" />,
  pending: <HourglassEmptyIcon aria-hidden="true" />,
  neutral: <RemoveCircleOutlineIcon aria-hidden="true" />,
};

/** Palette key used for the icon and border; text stays text.primary for contrast. */
const PALETTE: Record<UxStatusTone, 'success' | 'warning' | 'error' | 'info' | 'secondary'> = {
  success: 'success',
  warning: 'warning',
  error: 'error',
  info: 'info',
  pending: 'info',
  neutral: 'secondary',
};

export interface StatusChipProps {
  tone: UxStatusTone;
  /** Required visible text: the meaning must survive with colour removed. */
  label: string;
  size?: 'small' | 'medium';
  sx?: SxProps<Theme>;
}

export function StatusChip({ tone, label, size = 'medium', sx }: StatusChipProps) {
  const text = label.trim();
  if (text.length === 0) {
    throw new Error('StatusChip requires a visible text label (status is never colour-only).');
  }
  const key = PALETTE[tone];
  return (
    <Chip
      data-ux-status={tone}
      icon={ICONS[tone]}
      label={text}
      size={size}
      variant="outlined"
      sx={[
        (theme) => ({
          color: theme.palette.text.primary,
          borderColor: theme.palette[key].dark,
          borderWidth: 2,
          fontWeight: 600,
          maxWidth: '100%',
          '& .MuiChip-icon': { color: theme.palette[key].dark },
          '& .MuiChip-label': { whiteSpace: 'normal' },
          height: 'auto',
          minHeight: size === 'small' ? 28 : 32,
        }),
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    />
  );
}

export default StatusChip;
