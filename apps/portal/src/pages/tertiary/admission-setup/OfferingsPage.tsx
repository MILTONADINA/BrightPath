/** b0101: programme offerings, drafted by one person and published by another. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { DraftList } from './DraftList';
import { PagedSelect } from './PagedSelect';
import { SchoolPage } from './SchoolPage';
import { useSetupWrite } from './useSetupWrite';

const EMPTY = { programme_ref: '', title: '', audience: '', from: '', to: '' };
const dated = { type: 'datetime-local', slotProps: { inputLabel: { shrink: true } } } as const;

function OfferingDraftForm({ organizationId }: { organizationId: string }) {
  const online = useOnlineStatus();
  const { write, failure } = useSetupWrite();
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY, next: string) => setForm((prev) => ({ ...prev, [key]: next }));
  const complete = form.programme_ref && form.title.trim() && form.audience && form.from;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete || !online || write.isPending) return;
    write.mutate({
      path: 'offering-drafts',
      content: {
        organization_id: organizationId,
        programme_ref: form.programme_ref,
        title: form.title.trim(),
        audience: form.audience,
        published_from: new Date(form.from).toISOString(),
        ...(form.to ? { published_to: new Date(form.to).toISOString() } : {}),
      },
    });
  };

  return (
    <Box component="form" onSubmit={submit} aria-label="Offering draft" sx={{ display: 'grid', gap: 2 }}>
      <PagedSelect
        path="admission-programmes"
        label="Programme"
        organizationId={organizationId}
        value={form.programme_ref}
        optionLabel={(row) => `${row.name} (${row.code})`}
        onChange={(id) => set('programme_ref', id)}
      />
      <TextField required label="Title" value={form.title} onChange={(e) => set('title', e.target.value)} />
      <TextField
        select
        required
        label="Audience"
        value={form.audience}
        onChange={(e) => set('audience', e.target.value)}
      >
        <MenuItem value="public">Public</MenuItem>
        <MenuItem value="group">School group only</MenuItem>
      </TextField>
      <TextField {...dated} required label="Open from" value={form.from} onChange={(e) => set('from', e.target.value)} />
      <TextField {...dated} label="Open until (optional)" value={form.to} onChange={(e) => set('to', e.target.value)} />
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

export default function OfferingsPage() {
  return (
    <SchoolPage title="Admission offerings">
      {(organizationId) => (
        <>
          <Typography variant="h5" component="h2">
            Draft an offering
          </Typography>
          <OfferingDraftForm organizationId={organizationId} />
          <Typography variant="h5" component="h2">
            Drafts
          </Typography>
          <DraftList kind="offering" organizationId={organizationId} />
        </>
      )}
    </SchoolPage>
  );
}
