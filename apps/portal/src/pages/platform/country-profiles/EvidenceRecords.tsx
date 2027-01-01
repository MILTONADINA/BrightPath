import { useState } from 'react';
import { Box, Button, List, ListItem, ListItemText, Stack, TextField, Typography } from '@mui/material';
import type { EvidenceRecord } from './recordsApi';

const EMPTY = { record_title: '', record_source: '', source_date: '' };

interface Props {
  records: EvidenceRecord[];
  more: boolean;
  busy: boolean;
  onMore: () => void;
  onDraft: (record: typeof EMPTY) => Promise<boolean>;
  onVerify: (record: EvidenceRecord) => void;
}

/** One operator drafts a record, another verifies it. */
export function EvidenceRecords({ records, more, busy, onMore, onDraft, onVerify }: Props) {
  const [form, setForm] = useState(EMPTY);
  const complete = form.record_title.trim() && form.record_source.trim() && form.source_date;
  return (
    <Box component="section" aria-labelledby="evidence-title" sx={{ maxWidth: 720, mb: 4 }}>
      <Typography id="evidence-title" variant="h5" component="h2" sx={{ mb: 1 }}>
        Evidence records
      </Typography>
      <List aria-label="Evidence records">
        {records.map((record) => (
          <ListItem key={record.id} disableGutters sx={{ flexWrap: 'wrap', gap: 2 }}>
            <ListItemText
              primary={record.record_title}
              secondary={`${record.record_source}, ${record.source_date}. ${record.verified ? 'Verified' : 'Not verified'}`}
              sx={{ overflowWrap: 'anywhere' }}
            />
            {!record.verified && record.drafted_by_me && (
              <Typography variant="body2">Another operator must verify it.</Typography>
            )}
            {!record.verified && !record.drafted_by_me && (
              <Button variant="outlined" disabled={busy} onClick={() => onVerify(record)}>
                Verify {record.record_title}
              </Button>
            )}
          </ListItem>
        ))}
      </List>
      {!busy && records.length === 0 && <Typography sx={{ mb: 2 }}>No evidence record yet.</Typography>}
      {more && <Button onClick={onMore} disabled={busy}>Load more records</Button>}
      <Stack spacing={2} alignItems="flex-start" sx={{ mt: 2 }}>
        <TextField fullWidth label="Record title" value={form.record_title} inputProps={{ maxLength: 200 }} onChange={(e) => setForm({ ...form, record_title: e.target.value })} />
        <TextField fullWidth label="Record source" value={form.record_source} inputProps={{ maxLength: 500 }} onChange={(e) => setForm({ ...form, record_source: e.target.value })} />
        <TextField label="Source date" type="date" value={form.source_date} InputLabelProps={{ shrink: true }} onChange={(e) => setForm({ ...form, source_date: e.target.value })} />
        <Button
          variant="contained"
          disabled={busy || !complete}
          onClick={() => { void onDraft(form).then((saved) => { if (saved) setForm(EMPTY); }); }}
        >
          Save evidence record
        </Button>
      </Stack>
    </Box>
  );
}
