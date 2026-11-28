/**
 * Shared presentation for feature 43 leave screens: status chips (text plus
 * icon), state alerts and the copy for each coded refusal (FR-011, FR-012,
 * US-43.7). No component here talks to the network.
 */
import { Alert, AlertTitle, Button, Chip } from '@mui/material';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { TARGET_SX, STATE_META, LEAVE_ERROR_COPY } from './leave-ui.helpers';

/** 48 px minimum target for every interactive control (WCAG 2.2 AA, spec). */

export type ChipColor = 'default' | 'info' | 'success' | 'warning' | 'error';

/** Status is always text plus icon, never colour alone. */
export function LeaveStatusChip({ state }: { state: string }) {
  const meta = STATE_META[state] ?? { label: 'Status unknown', color: 'default' as ChipColor, icon: <HelpOutlineIcon /> };
  return <Chip size="medium" icon={meta.icon} label={meta.label} color={meta.color} variant="outlined" />;
}

/** Shown whenever the leave service is disabled or unavailable (FR-012, US-43.7). */
export const EMERGENCY_PROCEDURE_COPY =
  'If you need emergency leave while this service is unavailable, use your school’s paper emergency leave procedure. HR records it here once, later.';

export function DisabledOrDeniedState({ kind, title }: { kind: 'disabled' | 'denied'; title: string }) {
  return (
    <Alert severity={kind === 'disabled' ? 'info' : 'warning'} role="status">
      <AlertTitle>{title}</AlertTitle>
      {LEAVE_ERROR_COPY[kind]} {EMERGENCY_PROCEDURE_COPY}
    </Alert>
  );
}

export function OfflineState() {
  return (
    <Alert severity="warning" role="status">
      <AlertTitle>You are offline</AlertTitle>
      Leave needs a connection. Nothing is saved on this device. {EMERGENCY_PROCEDURE_COPY}
    </Alert>
  );
}

export function LoadErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" onClick={onRetry} sx={TARGET_SX}>
          Try again
        </Button>
      }
    >
      <AlertTitle>Leave could not be loaded</AlertTitle>
      This is an error, not an empty list. {EMERGENCY_PROCEDURE_COPY}
    </Alert>
  );
}
