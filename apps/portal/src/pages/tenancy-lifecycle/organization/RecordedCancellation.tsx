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
  const [billing, setBilling] = useState<string | null>(null);

  const withdraw = async () => {
    setStep('saving');
    setError(null);
    try {
      const { data } = await backendApi.post<{ state: string; billing_stop_state: string }>(
        `/platform/tenants/${tenantId}/cancellations/${cancellation.id}/withdraw`,
        {}
      );
      if (data.state !== 'withdrawn') {
        setError('Withdrawal could not be confirmed. Reload to check the cancellation.');
        setStep('shown');
        return;
      }
      setBilling(data.billing_stop_state);
      setStep('done');
      onWithdrawn();
    } catch (err) {
      setStep('shown');
      if (!lapsed(err)) setError(platformRefusalMessage(err));
    }
  };

  if (step === 'done') {
    return (
      <Alert severity={billing === 'pending' ? 'success' : 'warning'} role="status">
        Cancellation withdrawn. Service continues.
        {billing === 'stopped' && ' Billing had already been stopped. Ask the platform to restart it.'}
        {billing === 'indeterminate' &&
          ' A billing stop was already under way. Ask the platform to check whether billing needs to restart.'}
        {billing !== 'pending' && billing !== 'stopped' && billing !== 'indeterminate' &&
          ' Billing status is unknown. Ask the platform to check it.'}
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
