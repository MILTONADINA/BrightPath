/**
 * Provisioning intent state (feature 14, US-14.4): a state chip with text and
 * icon (never colour alone), a two-step Stepper, the server's recovery hint
 * and the actions the state allows. PENDING and FAILED retry the SAME intent;
 * ABANDONED needs a new intent; COMMITTED needs nothing.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import type { ReactElement } from 'react';
import {
  isProvisioningState,
  type ProvisionResultView,
  type ProvisioningState,
} from '@/lib/api/platform-tenant-lifecycle';
import { COPY, PROVISIONING_STATE_LABEL } from './tenant-lifecycle-copy';

const STATE_ICON: Record<ProvisioningState, ReactElement> = {
  PENDING: <HourglassEmptyIcon />,
  COMMITTED: <CheckCircleOutlineIcon />,
  ABANDONED: <HighlightOffIcon />,
  FAILED: <ErrorOutlineIcon />,
};

const STATE_COLOR: Record<ProvisioningState, 'default' | 'success' | 'warning' | 'error'> = {
  PENDING: 'warning',
  COMMITTED: 'success',
  ABANDONED: 'default',
  FAILED: 'error',
};

const STATE_MESSAGE: Record<ProvisioningState, string> = {
  PENDING: COPY.provisioning.pending,
  COMMITTED: COPY.provisioning.committed,
  ABANDONED: COPY.provisioning.abandoned,
  FAILED: COPY.provisioning.failed,
};

export interface ProvisioningStatusCardProps {
  intentId: string;
  result: ProvisionResultView;
  canRetry: boolean;
  busy: boolean;
  onRetry: () => void;
  onRefresh: () => void;
  onStartNew: () => void;
}

export function ProvisioningStatusCard({
  intentId,
  result,
  canRetry,
  busy,
  onRetry,
  onRefresh,
  onStartNew,
}: ProvisioningStatusCardProps) {
  const T = COPY.provisioning;
  // An unknown state is shown as pending: the screen never claims success it was not told.
  const state: ProvisioningState = isProvisioningState(result.state) ? result.state : 'PENDING';
  const retryable = state === 'PENDING' || state === 'FAILED';

  return (
    <Paper variant="outlined" component="section" aria-label={T.title} sx={{ p: 2, display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
        <Chip
          icon={STATE_ICON[state]}
          label={PROVISIONING_STATE_LABEL[state]}
          color={STATE_COLOR[state]}
          variant="outlined"
        />
        <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
          {T.referenceLine(intentId)}
        </Typography>
      </Box>

      <Stepper activeStep={state === 'COMMITTED' ? 2 : 1} alternativeLabel>
        <Step completed>
          <StepLabel>{T.stepRequested}</StepLabel>
        </Step>
        <Step completed={state === 'COMMITTED'}>
          <StepLabel error={state === 'FAILED' || state === 'ABANDONED'}>{T.stepCommitted}</StepLabel>
        </Step>
      </Stepper>

      <Alert severity={state === 'COMMITTED' ? 'success' : state === 'PENDING' ? 'info' : 'warning'} role="status">
        <Typography variant="body2">{STATE_MESSAGE[state]}</Typography>
        {result.recovery_hint && <Typography variant="body2">{result.recovery_hint}</Typography>}
        {result.tenant_id && <Typography variant="body2">{T.tenantLine(result.tenant_id)}</Typography>}
      </Alert>

      {retryable && !canRetry && <Typography variant="body2">{T.retryNeedsDetails}</Typography>}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {retryable && (
          <Button variant="contained" onClick={onRetry} disabled={busy || !canRetry} sx={{ minHeight: 48 }}>
            {T.retry}
          </Button>
        )}
        <Button variant="outlined" onClick={onRefresh} disabled={busy} sx={{ minHeight: 48 }}>
          {T.refresh}
        </Button>
        {state === 'ABANDONED' && (
          <Button variant="outlined" onClick={onStartNew} disabled={busy} sx={{ minHeight: 48 }}>
            {T.startNew}
          </Button>
        )}
      </Box>
    </Paper>
  );
}
