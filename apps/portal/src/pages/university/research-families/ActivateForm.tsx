import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  activateResearchFamily,
  CATALOGUE_REASON_MAX,
  PROFILE_VERSION_MAX,
  RESEARCH_FAMILIES,
  RESEARCH_FAMILY_LABELS,
  type ResearchFamily,
} from '@/lib/api/university/research-families';
import { useIntentWrite } from './useIntentWrite';

export function ActivateForm({ school, online, onDone }: { school: string; online: boolean; onDone: () => void }) {
  const [family, setFamily] = useState<ResearchFamily | ''>('');
  const [version, setVersion] = useState('');
  const [reason, setReason] = useState('');
  const { busy, failure, submit } = useIntentWrite(() => {
    setVersion('');
    setReason('');
    onDone();
  });
  const ready = family !== '' && version.trim() !== '' && reason.trim() !== '';

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const body = { family, profile_version: version.trim(), reason: reason.trim() };
    void submit(JSON.stringify(body), (intent_id) => activateResearchFamily(school, { ...body, intent_id }));
  };

  return (
    <Paper component="form" onSubmit={send} sx={{ p: 2 }} aria-label="Activate a research family">
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">Activate a research family</Typography>
        <TextField select label="Research family" value={family} onChange={(e) => setFamily(e.target.value as ResearchFamily)}>
          {RESEARCH_FAMILIES.map((id) => (
            <MenuItem key={id} value={id}>{RESEARCH_FAMILY_LABELS[id]}</MenuItem>
          ))}
        </TextField>
        <TextField label="Profile version" value={version} onChange={(e) => setVersion(e.target.value)} inputProps={{ maxLength: PROFILE_VERSION_MAX }} />
        <TextField label="Reason" value={reason} multiline onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: CATALOGUE_REASON_MAX }} />
        {failure && <Alert severity="error" role="alert">{failure}</Alert>}
        <Button type="submit" variant="contained" disabled={!ready || busy || !online} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
          {busy ? 'Activating…' : 'Activate'}
        </Button>
      </Stack>
    </Paper>
  );
}
