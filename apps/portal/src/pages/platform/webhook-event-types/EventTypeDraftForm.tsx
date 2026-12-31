import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import type { EventTypeDraft } from '@/lib/api/platform/webhook-event-types';

const FIELDS = [
  ['event_type', 'Event type (for example fee.issued)', 'text'],
  ['source_version', 'Draft version', 'number'],
  ['schema_version', 'Schema version', 'text'],
  ['payload_contract_ref', 'Payload contract reference', 'text'],
  ['allowed_fields', 'Allowed fields (comma separated)', 'text'],
  ['data_classes', 'Data classes (comma separated)', 'text'],
  ['max_payload_bytes', 'Largest payload in bytes', 'number'],
  ['valid_from', 'Approval evidence valid from', 'datetime-local'],
  ['valid_until', 'Approval evidence valid until', 'datetime-local'],
  ['provenance_ref', 'Source reference', 'text'],
  ['reason', 'Reason', 'text'],
] as const;

type Values = Record<(typeof FIELDS)[number][0], string>;

const EMPTY: Values = {
  event_type: '', source_version: '1', schema_version: '', payload_contract_ref: '',
  allowed_fields: '', data_classes: '', max_payload_bytes: '', valid_from: '',
  valid_until: '', provenance_ref: '', reason: '',
};

const list = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);

function toDraft(v: Values): EventTypeDraft {
  return {
    ...v,
    source_version: Number(v.source_version),
    max_payload_bytes: Number(v.max_payload_bytes),
    allowed_fields: list(v.allowed_fields),
    data_classes: list(v.data_classes),
    valid_from: new Date(v.valid_from).toISOString(),
    valid_until: new Date(v.valid_until).toISOString(),
  };
}

export function EventTypeDraftForm({ busy, onSubmit }: { busy: boolean; onSubmit: (draft: EventTypeDraft) => void }) {
  const [values, setValues] = useState<Values>(EMPTY);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(toDraft(values));
  };
  return (
    <Box component="form" aria-label="Draft an event type" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      {FIELDS.map(([name, label, type]) => (
        <TextField
          key={name}
          required
          label={label}
          type={type}
          value={values[name]}
          onChange={(event) => setValues({ ...values, [name]: event.target.value })}
          slotProps={{ inputLabel: type === 'datetime-local' ? { shrink: true } : undefined }}
        />
      ))}
      <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48, justifySelf: 'start' }}>
        Save draft
      </Button>
    </Box>
  );
}
