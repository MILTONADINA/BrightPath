/**
 * Feature 41 FR-009e: the backend answers the tenant owner without a fresh
 * TENANT_LIFECYCLE step-up as not granted, so the screen takes the step-up
 * before its first call. Outside BFF session mode there is no purpose step-up
 * and the screen renders as before; the server still decides.
 */
import { useCallback, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useStepUp } from '@/components/web-session/useStepUp';
import { isBffSessionMode } from '@/lib/web-session/session-mode';
import { StepUpLapseContext } from './step-up-lapse';

export default function OwnerStepUpGate({ children }: { children: ReactNode }) {
  const { requestStepUp } = useStepUp();
  const [confirmed, setConfirmed] = useState(() => !isBffSessionMode());

  const [lapsed, setLapsed] = useState(false);
  const lapse = useCallback(() => {
    setLapsed(true);
    setConfirmed(false);
  }, []);

  if (confirmed) {
    return (
      <StepUpLapseContext.Provider value={isBffSessionMode() ? lapse : null}>
        {children}
      </StepUpLapseContext.Provider>
    );
  }

  const confirm = async () => {
    if (await requestStepUp('TENANT_LIFECYCLE')) setConfirmed(true);
  };

  return (
    <Stack spacing={2} sx={{ p: 3, alignItems: 'flex-start' }}>
      <Alert severity="info">
        {lapsed
          ? 'Your confirmation has expired or the request was refused. Confirm it is you again. Only the organization owner can manage it.'
          : 'Confirm it is you to manage your organization.'}
      </Alert>
      <Button variant="contained" onClick={() => void confirm()}>
        Confirm identity
      </Button>
    </Stack>
  );
}
