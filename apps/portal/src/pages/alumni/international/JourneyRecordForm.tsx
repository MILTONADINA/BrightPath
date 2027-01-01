/** Feature 49 FR-021: enter the consent, privacy and recovery evidence of one journey. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import {
  enterJourneyRecord,
  JOURNEYS,
  type Journey,
  type JourneyRecordInput,
} from '@/lib/api/alumni-journey-records';
import { useContentIntent } from '../outcomes-receipts/useContentIntent';

const STATEMENTS = [
  ['consent_statement', 'Consent evidence'],
  ['privacy_statement', 'Privacy evidence'],
  ['recovery_statement', 'Recovery evidence'],
] as const;

export function JourneyRecordForm({ school }: { school: string }) {
  const [journey, setJourney] = useState<Journey | ''>('');
  const [text, setText] = useState<Record<string, string>>({});
  const [validUntil, setValidUntil] = useState('');
  const enter = useContentIntent<{ school: string; input: JourneyRecordInput }>(
    'journey-record-enter',
    (v, intentId) => enterJourneyRecord(v.school, v.input, intentId),
    ['alumni-journey-records', school]
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!journey || !validUntil) return;
    const statements = Object.fromEntries(
      STATEMENTS.map(([key]) => [key, text[key]?.trim()]).filter(([, value]) => value)
    );
    enter.mutate({
      school,
      input: { journey, ...statements, valid_until: `${validUntil}T00:00:00.000Z` },
    });
  };
  return (
    <Box
      component="form"
      onSubmit={submit}
      aria-label="Enter journey evidence"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 560 }}
    >
      <TextField
        select
        required
        label="Journey"
        value={journey}
        onChange={(e) => setJourney(e.target.value as Journey)}
      >
        {JOURNEYS.map((j) => (
          <MenuItem key={j} value={j}>
            {j}
          </MenuItem>
        ))}
      </TextField>
      {STATEMENTS.map(([key, label]) => (
        <TextField
          key={key}
          label={label}
          multiline
          value={text[key] ?? ''}
          onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
      ))}
      <TextField
        required
        type="date"
        label="Valid until"
        value={validUntil}
        onChange={(e) => setValidUntil(e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {enter.isError && <Alert severity="error">The record was not accepted.</Alert>}
      {enter.isSuccess && (
        <Alert severity="success">Record entered. Another person must verify it.</Alert>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={enter.isPending || !journey || !validUntil}
        sx={{ alignSelf: 'flex-start', minHeight: 44 }}
      >
        Enter record
      </Button>
    </Box>
  );
}
