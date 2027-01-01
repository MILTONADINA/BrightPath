/** Feature 38 FR-015.b: issue one dated authority for the chosen learner. */
import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';
import {
  handoverErrorText,
  issueHandoverAuthority,
  type IssueHandoverBody,
} from '@/lib/api/transport/handover-authorities';

const EMPTY = { recipient: '', from: '', to: '', verification: '', reason: '' };

export function IssueHandoverForm({ studentId, onIssued }: { studentId: string; onIssued: () => void }) {
  const sending = useRef(false);
  const intent = useRef<{ content: string; body: IssueHandoverBody } | null>(null);
  const [values, setValues] = useState(EMPTY);
  // The exact request whose outcome is unknown; only it may be sent again.
  const [pending, setPending] = useState<IssueHandoverBody | null>(null);
  useUnsavedInputGuard(Object.values(values).some(Boolean), JSON.stringify(values));
  const issue = useMutation({
    mutationFn: issueHandoverAuthority,
    onSuccess: () => {
      intent.current = null;
      setPending(null);
      setValues(EMPTY);
      onIssued();
    },
    onSettled: () => { sending.current = false; },
    onError: (error, body) => setPending(isSaveOutcomeUnknown(error) ? body : null),
  });
  function send(body: IssueHandoverBody) {
    if (sending.current) return;
    sending.current = true;
    issue.mutate(body);
  }
  const locked = issue.isPending || !!pending;
  const complete = !!(values.recipient.trim() && values.to && values.verification.trim() && values.reason.trim());
  const field = (key: keyof typeof EMPTY, label: string, max?: number, type?: string) => (
    <TextField
      label={label}
      type={type}
      value={values[key]}
      disabled={locked}
      required={key !== 'from'}
      onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
      slotProps={{ htmlInput: { maxLength: max }, ...(type ? { inputLabel: { shrink: true } } : {}) }}
    />
  );
  return (
    <Stack
      spacing={2}
      component="form"
      aria-label="Issue a handover authority"
      onSubmit={(event) => {
        event.preventDefault();
        if (sending.current || pending || !complete) return;
        const fields = {
          student_id: studentId,
          recipient_ref: values.recipient.trim(),
          valid_from: values.from ? new Date(values.from).toISOString() : '',
          valid_to: new Date(values.to).toISOString(),
          verification_ref: values.verification.trim(),
          reason: values.reason.trim(),
        };
        const content = JSON.stringify(fields);
        if (intent.current?.content !== content) {
          intent.current = { content, body: {
            ...fields, intent_id: newIntentId(), valid_from: fields.valid_from || new Date().toISOString(),
          } };
        }
        send(intent.current.body);
      }}
    >
      <Typography variant="h6" component="h2">Issue an authority</Typography>
      <Typography color="text.secondary">
        The school decides who may receive a learner. The software does not check custody or consent.
      </Typography>
      {field('recipient', 'Recipient reference (presented at handover)', 100)}
      {field('from', 'Starts (leave empty for now)', undefined, 'datetime-local')}
      {field('to', 'Ends', undefined, 'datetime-local')}
      {field('verification', 'Verification reference (where the check is recorded)', 200)}
      {field('reason', 'Reason', 500)}
      {issue.isError && (
        <Alert severity={pending ? 'warning' : 'error'}>
          {pending ? 'The outcome is unknown: the authority may or may not have been issued.' : handoverErrorText(issue.error)}
        </Alert>
      )}
      {pending ? (
        <Button variant="contained" disabled={issue.isPending} onClick={() => send(pending)} sx={{ minHeight: 48 }}>
          Send the same request again
        </Button>
      ) : (
        <Button type="submit" variant="contained" disabled={!complete || issue.isPending} sx={{ minHeight: 48 }}>
          Issue authority
        </Button>
      )}
    </Stack>
  );
}
