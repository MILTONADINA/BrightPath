/**
 * Record an authorized safety action (US-10.3, FR-006). A withdrawn share or
 * revoked consent never blocks it: the backend reads no share row. The action
 * code is upper-snake text because no closed code list is decided yet.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  classifyCounselingError,
  newIntentId,
  type SafetyActionRecord,
  counselingSaveText,
} from '@/lib/api/counseling-cases';
import { useRecordSafetyAction } from '@/hooks/useCounselingCases';
import { CounselingDenied, CounselingStatusChip } from '../CounselingStates';
import { TOUCH_TARGET } from '../counseling-states.shared';

const CODE_PATTERN = /^[A-Z][A-Z_]{2,39}$/;

export default function SafetyActionForm({ caseId }: { caseId: string }) {
  const record = useRecordSafetyAction(caseId);
  const intentRef = useRef<string | null>(null);
  const [code, setCode] = useState('');
  const [recipient, setRecipient] = useState('');
  const [result, setResult] = useState<SafetyActionRecord | null>(null);

  const failure = record.error ? classifyCounselingError(record.error) : null;
  if (failure?.kind === 'denied') return <CounselingDenied area="Safety actions" />;

  const codeValid = CODE_PATTERN.test(code);
  const ready = codeValid && Boolean(recipient.trim());

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    intentRef.current = intentRef.current ?? newIntentId();
    record.mutate(
      { input: { action_code: code, recipient_principal_id: recipient.trim() }, intentId: intentRef.current },
      {
        onSuccess: (row) => {
          intentRef.current = null;
          setResult(row);
        },
      }
    );
  };

  return (
    <Stack component="form" spacing={1.5} onSubmit={onSubmit} aria-label="Record a safety action">
      <Typography variant="h6" component="h2">
        Safety action
      </Typography>
      <TextField
        label="Action code"
        value={code}
        onChange={(e) => {
          intentRef.current = null;
          setCode(e.target.value.toUpperCase());
        }}
        error={code.length > 0 && !codeValid}
        helperText="Capital letters and underscores, for example WELFARE_CHECK."
        required
      />
      <TextField
        label="Recipient (principal id)"
        value={recipient}
        onChange={(e) => {
          intentRef.current = null;
          setRecipient(e.target.value);
        }}
        required
      />
      {failure ? (
        <Alert severity="error" role="alert">
          {counselingSaveText(record.error, 'The safety action could not be recorded. Please try again or escalate by phone.')}
        </Alert>
      ) : null}
      <Button
        type="submit"
        variant="contained"
        color="warning"
        disabled={!ready || record.isPending}
        sx={{ ...TOUCH_TARGET, alignSelf: 'flex-start' }}
      >
        Record safety action
      </Button>
      {result ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} role="status">
          <Typography>{result.action_code}</Typography>
          <CounselingStatusChip status={result.state} />
        </Stack>
      ) : null}
    </Stack>
  );
}
