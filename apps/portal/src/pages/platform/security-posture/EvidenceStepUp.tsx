import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useStepUp } from '@/components/web-session/useStepUp';
import { OPERATOR_STEP_UP } from './release-evidence-api';

/** A read refused for a missing second factor: confirm, then read again. */
export function EvidenceStepUp({ onConfirmed }: { onConfirmed: () => void }) {
  const { requestStepUp } = useStepUp();
  const confirm = async () => {
    if (await requestStepUp(OPERATOR_STEP_UP)) onConfirmed();
  };
  return (
    <Alert severity="info" action={<Button onClick={() => void confirm()}>Confirm it is you</Button>}>
      Confirm your second factor to read release evidence.
    </Alert>
  );
}
