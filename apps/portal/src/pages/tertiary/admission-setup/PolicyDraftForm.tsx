/** b0101: draft one admission policy version. No value is defaulted. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useSetupWrite } from './useSetupWrite';

interface Field {
  key: string;
  label: string;
  type?: 'number' | 'yesno';
}

const VERSIONED: Field[] = [
  { key: 'authority', label: 'Approving authority' },
  { key: 'version_label', label: 'Version label' },
];

/** The kinds the admission chain needs. */
const KINDS: Record<string, { label: string; fields: Field[] }> = {
  qualification: { label: 'Qualifications', fields: VERSIONED },
  programme: {
    label: 'Programme admission rules',
    fields: [
      { key: 'criteria_version', label: 'Criteria version' },
      { key: 'appeal_window_days', label: 'Appeal window in days', type: 'number' },
      { key: 'offer_validity_days', label: 'Offer validity in days', type: 'number' },
    ],
  },
  fee: { label: 'Fees', fields: VERSIONED },
  accommodation: { label: 'Accommodation', fields: VERSIONED },
  admission_number_format: {
    label: 'Admission number format',
    fields: [
      { key: 'namespace', label: 'Number prefix' },
      { key: 'include_year', label: 'Include the year', type: 'yesno' },
      { key: 'sequence_pad', label: 'Digits in the sequence', type: 'number' },
      { key: 'separator', label: 'Separator' },
    ],
  },
};

const value = (field: Field, raw: string) => {
  if (field.type === 'number') return Number(raw);
  if (field.type === 'yesno') return raw === 'yes';
  return raw.trim();
};

export function PolicyDraftForm({ organizationId }: { organizationId: string }) {
  const online = useOnlineStatus();
  const { write, failure } = useSetupWrite();
  const [kind, setKind] = useState('');
  const [form, setForm] = useState<Record<string, string>>({});
  const fields = KINDS[kind]?.fields ?? [];
  const complete = fields.length > 0 && fields.every((f) => form[f.key]?.trim());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete || !online || write.isPending) return;
    write.mutate({
      path: 'policy-drafts',
      content: {
        organization_id: organizationId,
        policy_kind: kind,
        body: Object.fromEntries(fields.map((f) => [f.key, value(f, form[f.key])])),
      },
    });
  };

  return (
    <Box component="form" onSubmit={submit} aria-label="Policy draft" sx={{ display: 'grid', gap: 2 }}>
      <TextField
        select
        required
        label="Policy kind"
        value={kind}
        onChange={(e) => {
          setKind(e.target.value);
          setForm({});
        }}
      >
        {Object.entries(KINDS).map(([key, entry]) => (
          <MenuItem key={key} value={key}>
            {entry.label}
          </MenuItem>
        ))}
      </TextField>
      {fields.map((field) => (
        <TextField
          key={field.key}
          required
          select={field.type === 'yesno'}
          type={field.type === 'number' ? 'number' : 'text'}
          label={field.label}
          value={form[field.key] ?? ''}
          onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
        >
          {field.type === 'yesno' && <MenuItem value="yes">Yes</MenuItem>}
          {field.type === 'yesno' && <MenuItem value="no">No</MenuItem>}
        </TextField>
      ))}
      {failure && (
        <Alert severity="error" role="alert">
          {failure}
        </Alert>
      )}
      {write.isSuccess && <Alert severity="success">Draft saved. Another person publishes it.</Alert>}
      <Box>
        <Button type="submit" variant="contained" disabled={!complete || !online || write.isPending}>
          Save draft
        </Button>
      </Box>
    </Box>
  );
}
