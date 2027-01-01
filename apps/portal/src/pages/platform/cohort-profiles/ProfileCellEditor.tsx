import { useState, type FormEvent } from 'react';
import { Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { DIMENSIONS, named, withdrawn, type Cell } from './profile-cell-model';

interface Props {
  published: Cell[];
  busy: boolean;
  draft: (cells: Cell[], reason: string) => void;
}

/**
 * The whole cell set of the next version, starting from the published one. No
 * route lists evidence, so EVIDENCED is only ever carried, never entered.
 */
export function ProfileCellEditor({ published, busy, draft }: Props) {
  const [cells, setCells] = useState(published);
  const [reason, setReason] = useState('');
  const [dimension, setDimension] = useState<string>(DIMENSIONS[0]);
  const [subject, setSubject] = useState('');
  const [label, setLabel] = useState('');
  const added: Cell = { dimension, subject: subject.trim(), label: label.trim(), status: 'PLANNED' };
  const taken = cells.some((cell) => named(cell) === named(added));
  const set = (key: string, status: string) =>
    setCells((rows) => rows.map((cell) => (named(cell) === key ? { ...cell, status } : cell)));
  const add = () => {
    setCells((rows) => [...rows, added]);
    setSubject('');
    setLabel('');
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    draft(cells, reason);
  }
  return (
    <Box component="form" onSubmit={submit}>
      <Stack spacing={2}>
        <Typography component="h2" variant="h6">Next version</Typography>
        {cells.map((cell) => {
          const carried = published.find((row) => named(row) === named(cell) && row.evidence_ref);
          return (
            <Stack key={named(cell)} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
              <Typography sx={{ flex: 1, overflowWrap: 'anywhere' }}>{named(cell)} — {cell.label}</Typography>
              <TextField select label={`Status of ${named(cell)}`} value={cell.status} sx={{ minWidth: 180 }}
                onChange={(event) => set(named(cell), event.target.value)}>
                {carried && <MenuItem value="EVIDENCED">Evidenced</MenuItem>}
                <MenuItem value="PLANNED">Planned</MenuItem>
                <MenuItem value="UNAVAILABLE">Unavailable</MenuItem>
              </TextField>
              <Button aria-label={`Remove ${named(cell)}`}
                onClick={() => setCells((rows) => rows.filter((row) => named(row) !== named(cell)))}>
                Remove
              </Button>
            </Stack>
          );
        })}
        <TextField select label="Dimension" value={dimension} onChange={(event) => setDimension(event.target.value)}>
          {DIMENSIONS.map((value) => <MenuItem key={value} value={value}>{value.replace('_', ' ')}</MenuItem>)}
        </TextField>
        <TextField label="Subject" value={subject} slotProps={{ htmlInput: { maxLength: 64 } }}
          onChange={(event) => setSubject(event.target.value)} />
        <TextField label="Description" value={label} slotProps={{ htmlInput: { maxLength: 128 } }}
          onChange={(event) => setLabel(event.target.value)} />
        <Button variant="outlined" disabled={!added.subject || !added.label || taken} onClick={add}>Add cell</Button>
        <TextField required label="Reason" value={reason} slotProps={{ htmlInput: { maxLength: 500 } }}
          onChange={(event) => setReason(event.target.value)} />
        <Button type="submit" variant="contained" disabled={busy || !cells.length || !reason.trim()} sx={{ minHeight: 48 }}>
          Draft version
        </Button>
        {published.some((cell) => cell.status !== 'UNAVAILABLE') && (
          <Button color="error" disabled={busy || !reason.trim()} sx={{ minHeight: 48 }}
            onClick={() => draft(withdrawn(published), reason)}>
            Draft withdrawal of the published version
          </Button>
        )}
      </Stack>
    </Box>
  );
}
