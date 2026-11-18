/**
 * Shared payment status display (FR-021, FR-013). Icon plus text, never colour
 * alone; announced politely to screen readers. It renders exactly what
 * `derivePaymentDisplay` decides and has no action button, so no screen that
 * uses it can offer a new or retried charge.
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import EventNoteIcon from '@mui/icons-material/EventNote';
import { derivePaymentDisplay, type PaymentDisplayInput } from './provider-status';

const ICONS = {
  reconciliation_pending: <HourglassTopIcon fontSize="small" />,
  reserved: <HourglassTopIcon fontSize="small" />,
  settled: <CheckCircleOutlineIcon fontSize="small" />,
  failed: <HighlightOffIcon fontSize="small" />,
  unknown: <HelpOutlineIcon fontSize="small" />,
} as const;

const COLORS = {
  reconciliation_pending: 'warning',
  reserved: 'info',
  settled: 'success',
  failed: 'default',
  unknown: 'default',
} as const;

export interface PaymentStatusIndicatorProps extends PaymentDisplayInput {
  /** Show the plain-language guidance line under the chip. */
  showGuidance?: boolean;
}

export function PaymentStatusIndicator({
  showGuidance = true,
  ...input
}: PaymentStatusIndicatorProps) {
  const display = derivePaymentDisplay(input);
  return (
    <Box
      role="status"
      aria-live="polite"
      aria-label={`Payment status: ${display.label}`}
      data-status-kind={display.kind}
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-start' }}
    >
      <Chip
        icon={ICONS[display.kind]}
        label={display.label}
        color={COLORS[display.kind]}
        variant="outlined"
        sx={{ minHeight: 32, fontWeight: 600 }}
      />
      {showGuidance && (
        <Typography variant="body2" color="text.secondary">
          {display.guidance}
        </Typography>
      )}
      {display.overdueLabel && (
        <Chip
          icon={<EventNoteIcon fontSize="small" />}
          label={display.overdueLabel}
          variant="outlined"
          sx={{ minHeight: 32 }}
        />
      )}
    </Box>
  );
}
