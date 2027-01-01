/** Why an act was refused, by the server's stable code. */
import Alert from '@mui/material/Alert';
import { classifyAlumniOutcomesError } from '@/lib/api/alumni-outcomes';

const MESSAGES: Record<string, string> = {
  'ALUMNI.COHORT.TOO_SMALL': 'Too few alumni have consented for this figure.',
  'ALUMNI.EVIDENCE.DEFINITION_REQUIRED': 'Choose an active measure collected for research.',
  'ALUMNI.EVIDENCE.SOURCE_CHANGED': 'The records changed since this was entered. Enter it again.',
  'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED':
    'The school has not named you as an approver for this figure.',
  'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED':
    'Another person must do this: you wrote the receipt or its measure.',
};

export function ActionFailure({ error }: { error: unknown }) {
  if (!error) return null;
  const { code } = classifyAlumniOutcomesError(error);
  return (
    <Alert severity="error">
      {(code && MESSAGES[code]) ?? 'The action was not completed. Try again.'}
    </Alert>
  );
}
