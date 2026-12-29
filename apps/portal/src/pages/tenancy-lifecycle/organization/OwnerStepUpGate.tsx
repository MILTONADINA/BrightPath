/**
 * Feature 41 FR-009e: the backend answers the tenant owner without a fresh
 * TENANT_LIFECYCLE step-up as not granted, so the screen takes the step-up
 * before its first call. Outside BFF session mode there is no purpose step-up
 * and the screen renders as before; the server still decides.
 */
import { useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useStepUp } from '@/components/web-session/useStepUp';
import { isBffSessionMode } from '@/lib/web-session/session-mode';

export default function OwnerStepUpGate({ children }: { children: ReactNode }) {
  const { requestStepUp } = useStepUp();
  const [confirmed, setConfirmed] = useState(() => !isBffSessionMode());

  if (confirmed) return <>{children}</>;

  const confirm = async () => {
    if (await requestStepUp('TENANT_LIFECYCLE')) setConfirmed(true);
  };

  return (
    <Stack spacing={2} sx={{ p: 3, alignItems: 'flex-start' }}>
      <Alert severity="info">Confirm it is you to manage your organization.</Alert>
      <Button variant="contained" onClick={() => void confirm()}>
        Confirm identity
      </Button>
    </Stack>
  );
}
