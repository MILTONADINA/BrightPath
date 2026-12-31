/**
 * One new catalogue entry, created inactive. The record id is made here and
 * kept while the same content is unconfirmed, so a retry is the same intent.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  createPlanCatalogueEntry, planCatalogueUncertain, type PlanCatalogueKind,
} from '@/lib/api/platform/plan-catalogue-api';
import {
  RULE_TYPES, bodyFor, complete, fieldsFor, rowFieldsFor, type RuleType, type Values,
} from './plan-catalogue-forms';

const TARGET = { minHeight: 48 } as const;

export function CreateEntryForm({ kind, onCreated }: { kind: PlanCatalogueKind; onCreated: () => void }) {
  const [rule, setRule] = useState<RuleType>('annual_prepay');
  const [values, setValues] = useState<Values>({});
  const [rows, setRows] = useState<Values[]>([{}]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<'unknown' | 'refused' | null>(null);
  const intent = useRef<{ content: string; id: string } | null>(null);
  const columns = rowFieldsFor(kind, rule);
  const used = columns.length > 0 ? rows : [];
  const ready = complete(kind, rule, values, used);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    const body = bodyFor(kind, rule, values, used);
    const content = JSON.stringify(body);
    if (intent.current?.content !== content) intent.current = { content, id: crypto.randomUUID() };
    setBusy(true);
    setFailure(null);
    try {
      await createPlanCatalogueEntry(kind, { id: intent.current.id, ...body });
      intent.current = null;
      setValues({});
      setRows([{}]);
      onCreated();
    } catch (error) {
      setFailure(planCatalogueUncertain(error) ? 'unknown' : 'refused');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" onSubmit={(event: FormEvent) => { void submit(event); }} sx={{ mt: 3 }}>
      <Typography component="h2" variant="h6" gutterBottom>New entry</Typography>
      <Stack spacing={2}>
        {kind === 'pricing-rules' && (
          <TextField select label="Rule" value={rule} disabled={busy}
            onChange={(event) => { setRule(event.target.value as RuleType); setValues({}); setRows([{}]); }}>
            {RULE_TYPES.map((type) => <MenuItem key={type.value} value={type.value}>{type.label}</MenuItem>)}
          </TextField>
        )}
        {fieldsFor(kind, rule).map((field) => (
          <TextField key={field.name} label={field.label} required={!field.optional} disabled={busy}
            value={values[field.name] ?? ''}
            onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />
        ))}
        {used.map((row, index) => (
          <Stack key={index} direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            {columns.map((column) => (
              <TextField key={column.name} label={column.label} required disabled={busy} fullWidth
                value={row[column.name] ?? ''}
                onChange={(event) => setRows(rows.map((item, i) =>
                  i === index ? { ...item, [column.name]: event.target.value } : item))} />
            ))}
            {used.length > 1 && (
              <Button sx={TARGET} disabled={busy} aria-label={`Remove row ${index + 1}`}
                onClick={() => setRows(rows.filter((_item, i) => i !== index))}>Remove</Button>
            )}
          </Stack>
        ))}
        {columns.length > 0 && (
          <Button sx={TARGET} disabled={busy || rows.length >= 50} onClick={() => setRows([...rows, {}])}>
            Add row
          </Button>
        )}
        <Button type="submit" variant="contained" disabled={!ready || busy} sx={TARGET}>Create</Button>
        {failure && (
          <Alert severity={failure === 'unknown' ? 'warning' : 'error'} role="alert">
            {failure === 'unknown'
              ? 'We could not confirm whether the entry was recorded. Press Create again to repeat the same entry.'
              : 'Entry not recorded. Check the values and try again.'}
          </Alert>
        )}
      </Stack>
    </Box>
  );
}
