import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { OPERATIONS, PROVIDERS, evidenceDigest, type School } from './providerDecisionsApi';
import { holdsAccountNumber } from './accountNumberText';

const fields = [
  ['product_version', 'Product and version'],
  ['account_ref', 'Account reference (never a secret)'],
  ['country', 'Country (two uppercase letters)'],
  ['currency', 'Currency (three uppercase letters, empty for TOKENIZE)'],
  ['evidence', 'Contract evidence reference'],
];

export function ProviderDecisionDraftForm({ schools, busy, onDraft }: {
  schools: School[];
  busy: boolean;
  onDraft: (body: Record<string, unknown>, done: () => void) => void;
}) {
  const intent = useRef('');
  const preparing = useRef(false);
  const [unsafe, setUnsafe] = useState(false);
  const [failed, setFailed] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || preparing.current) return;
    setFailed(false);
    const form = event.currentTarget;
    const { evidence, currency, ...values } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if ([values.account_ref, values.product_version, evidence].some(holdsAccountNumber)) {
      setUnsafe(true);
      return;
    }
    setUnsafe(false);
    preparing.current = true;
    intent.current ||= crypto.randomUUID();
    const intentId = intent.current;
    const digest = await evidenceDigest(evidence);
    if (intentId !== intent.current) return;
    onDraft(
      {
        ...values,
        ...(currency ? { currency } : {}),
        intent_id: intent.current,
        environment: 'SANDBOX',
        evidence_digest: digest,
        valid_from: new Date(values.valid_from).toISOString(),
        valid_to: new Date(values.valid_to).toISOString(),
      },
      () => {
        form.reset();
        intent.current = '';
      },
    );
  };
  return (
    <Stack component="form" spacing={2} onSubmit={(event: FormEvent<HTMLFormElement>) => {
      if (busy || preparing.current) { event.preventDefault(); return; }
      void submit(event).catch(() => setFailed(true)).finally(() => { preparing.current = false; });
    }} onChange={() => { intent.current = ''; }}>
      <Typography variant="h6" component="h2">Draft a decision</Typography>
      <Typography>Sandbox only. Enter no credentials, account numbers or personal information.</Typography>
      {unsafe && <Alert severity="error">Use a reference, not an account number. Dates and numbers such as INV-2026-000123 are fine.</Alert>}
      {failed && <Alert severity="error">Could not prepare the draft. Check the fields and try again.</Alert>}
      <TextField required select label="School" name="organization_id" defaultValue="">
        {schools.map((school) => <MenuItem key={school.id} value={school.id}>{school.name}</MenuItem>)}
      </TextField>
      <TextField required select label="Operation" name="operation" defaultValue="">
        {OPERATIONS.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      <TextField required select label="Provider" name="provider" defaultValue="">
        {PROVIDERS.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      {fields.map(([name, label]) => <TextField required={name !== 'currency'} name={name} key={name} label={label} />)}
      {['valid_from', 'valid_to'].map((name) => (
        <TextField
          key={name} required name={name} type="datetime-local" slotProps={{ inputLabel: { shrink: true } }}
          label={name === 'valid_from' ? 'Start (local time)' : 'End (local time)'}
        />
      ))}
      <Button disabled={busy} type="submit">Save draft</Button>
    </Stack>
  );
}
