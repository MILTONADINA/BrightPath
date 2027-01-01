import { useState } from 'react';
import { Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useIntent, type DraftView, type Surface, type Write } from './redirect-allowlist-api';

interface Props {
  surface: Surface;
  busy: boolean;
  send: (write: Write) => void;
}

export function DraftForm({ surface, baseVersion, busy, send }: Props & { baseVersion: number }) {
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  const intent = useIntent();
  const origins = text.split('\n').map((line) => line.trim()).filter(Boolean);
  return (
    <Box component="form" aria-label="New draft" onSubmit={(event) => {
      event.preventDefault();
      const body = { surface, origins, reason: reason.trim() };
      // A newer version makes an earlier draft stale: the same list is then a new intent.
      send({ kind: 'draft', body: { intent_id: intent([baseVersion, body]), ...body } });
    }}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h2">New draft</Typography>
        <TextField label="Allowed origins (one per line, the complete list)" multiline minRows={3}
          value={text} required onChange={(event) => setText(event.target.value)} />
        <TextField label="Why this list changes" value={reason} required
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(event) => setReason(event.target.value)} />
        <Box>
          <Button type="submit" variant="contained" sx={{ minHeight: 48 }}
            disabled={busy || origins.length === 0 || !reason.trim()}>Save draft</Button>
        </Box>
      </Stack>
    </Box>
  );
}

export function PublishForm({ drafts, busy, send }: Omit<Props, 'surface'> & { drafts: DraftView[] }) {
  const [draftId, setDraftId] = useState('');
  const [reason, setReason] = useState('');
  const intent = useIntent();
  const chosen = drafts.find((draft) => draft.id === draftId);
  return (
    <Box component="form" aria-label="Publish a draft" onSubmit={(event) => {
      event.preventDefault();
      if (!chosen) return;
      const body = { reason: reason.trim(), base_version: chosen.base_version };
      send({ kind: 'publish', draftId: chosen.id, body: { intent_id: intent([chosen.id, body]), ...body } });
    }}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h2">Publish a draft</Typography>
        <Typography>A different operator from the one who saved the draft must publish it.</Typography>
        <TextField select label="Draft to publish" value={chosen ? draftId : ''}
          onChange={(event) => setDraftId(event.target.value)}>
          {drafts.map((draft) => (
            <MenuItem key={draft.id} value={draft.id}>
              {`${draft.reason} (${draft.origins.length} origins, ${new Date(draft.created_at).toLocaleString()})`}
            </MenuItem>
          ))}
        </TextField>
        {chosen && (
          <Box component="ul" aria-label="Origins in this draft">
            {chosen.origins.map((origin) => <li key={origin}>{origin}</li>)}
          </Box>
        )}
        <TextField label="Approval note" value={reason} required
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(event) => setReason(event.target.value)} />
        <Box>
          <Button type="submit" variant="contained" sx={{ minHeight: 48 }}
            disabled={busy || !chosen || !reason.trim()}>Publish</Button>
        </Box>
      </Stack>
    </Box>
  );
}

export function EndForm({ surface, origins, version, busy, send }: Props & { origins: string[]; version: number }) {
  const [origin, setOrigin] = useState('');
  const [reason, setReason] = useState('');
  const intent = useIntent();
  const chosen = origins.includes(origin) ? origin : '';
  return (
    <Box component="form" aria-label="End an address" onSubmit={(event) => {
      event.preventDefault();
      const body = { surface, origin: chosen, reason: reason.trim() };
      // After a newer version the same ending is a new act.
      send({ kind: 'end', body: { intent_id: intent([version, body]), ...body } });
    }}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h2">End an address</Typography>
        <Typography>The address is refused from the next request on. One operator can do this alone.</Typography>
        <TextField select label="Address to end" value={chosen} onChange={(event) => setOrigin(event.target.value)}>
          {origins.map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
        </TextField>
        <TextField label="Why it ends" value={reason} required
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(event) => setReason(event.target.value)} />
        <Box>
          <Button type="submit" variant="outlined" color="error" sx={{ minHeight: 48 }}
            disabled={busy || !chosen || !reason.trim()}>End address</Button>
        </Box>
      </Stack>
    </Box>
  );
}
