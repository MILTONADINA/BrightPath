import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/backend-api';
import { formatInstant, platformRefusalMessage } from '../platform/platform-lifecycle-shared';
import { useStepUpLapse } from './step-up-lapse';

export interface ScheduledCancellation {
  id: string;
  effective_at: string;
  billing_stop_state: string;
}

interface Props {
  tenantId: string;
  cancellation: ScheduledCancellation;
  online: boolean;
  onWithdrawn: () => void;
}

/** FR-018c: the recorded cancellation and its withdrawal until it takes effect. */
export default function RecordedCancellation({
  tenantId,
  cancellation,
  online,
  onWithdrawn,
}: Props) {
  const [step, setStep] = useState<'shown' | 'confirming' | 'saving' | 'done'>('shown');
  const [error, setError] = useState<string | null>(null);
  const lapsed = useStepUpLapse();
  const when = formatInstant(cancellation.effective_at);
  const billingStopped = cancellation.billing_stop_state !== 'pending';

  const withdraw = async () => {
    setStep('saving');
    setError(null);
    try {
      await backendApi.post(
        `/platform/tenants/${tenantId}/cancellations/${cancellation.id}/withdraw`,
        {}
      );
      setStep('done');
      onWithdrawn();
    } catch (err) {
      setStep('shown');
      if (!lapsed(err)) setError(platformRefusalMessage(err));
    }
  };

  if (step === 'done') {
    return (
      <Alert severity="success" role="status">
        Cancellation withdrawn. Service continues.
        {billingStopped &&
          ' Billing had already been stopped or is unconfirmed; ask the platform to restart it.'}
      </Alert>
    );
  }
  if (Date.parse(cancellation.effective_at) <= Date.now()) {
    return <Alert severity="warning">The cancellation took effect on {when}.</Alert>;
  }
  return (
    <Stack spacing={2} alignItems="flex-start">
      <Typography>
        A cancellation is recorded. Access changes on {when}. Export what you need before then.
      </Typography>
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {step === 'shown' ? (
        <Button variant="outlined" disabled={!online} onClick={() => setStep('confirming')}>
          Withdraw cancellation
        </Button>
      ) : (
        <>
          <Typography>Withdrawing keeps the service running past {when}.</Typography>
          <Button
            variant="contained"
            disabled={!online || step === 'saving'}
            onClick={() => {
              void withdraw();
            }}
          >
            Confirm withdrawal
          </Button>
        </>
      )}
    </Stack>
  );
}
