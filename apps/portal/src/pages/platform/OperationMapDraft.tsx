import { useState, type FormEvent } from 'react';
import { Alert, Autocomplete, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import {
  listMapChoices, mapError, type MapChoice, type MapDraft, type MapEntry,
} from '@/lib/api/entitlement-maps';

const label = (choice: MapChoice) => `${choice.name} (${choice.value})`;
const key = (entry: MapEntry) => `${entry.entitlement_key} → ${entry.operation_id}`;

function useChoices(operator: string, kind: 'feature' | 'operation') {
  return useQuery({
    queryKey: ['operation-map-choices', operator, kind],
    queryFn: () => listMapChoices(kind),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
}

export function OperationMapDraft({ operator, busy, submit }: {
  operator: string; busy: boolean; submit: (draft: MapDraft) => Promise<boolean>;
}) {
  const features = useChoices(operator, 'feature');
  const operations = useChoices(operator, 'operation');
  const [feature, setFeature] = useState<MapChoice | null>(null);
  const [picked, setPicked] = useState<MapChoice[]>([]);
  const [entries, setEntries] = useState<MapEntry[]>([]);
  const [reason, setReason] = useState('');
  const ready = entries.length > 0 && reason.trim() && !busy;

  const failed = features.isError ? features : operations.isError ? operations : null;
  if (failed) return (
    <Alert severity="error" action={<Button onClick={() => void failed.refetch()}>Retry</Button>}>
      {mapError(failed.error)}
    </Alert>
  );
  if (!features.data || !operations.data) return <Typography role="status">Loading choices…</Typography>;

  function add() {
    if (!feature) return;
    const added = picked.map((choice) => ({ entitlement_key: feature.value, operation_id: choice.value }));
    const known = new Set(entries.map(key));
    setEntries([...entries, ...added.filter((entry) => !known.has(key(entry)))]);
    setFeature(null);
    setPicked([]);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    if (await submit({ reason: reason.trim(), entries })) {
      setEntries([]);
      setReason('');
    }
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={(event) => void send(event)}>
          <Typography variant="h6" component="h2">Draft a new version</Typography>
          {!features.data.length && <Alert severity="info">No active plan features are available.</Alert>}
          <Autocomplete options={features.data} value={feature} disabled={busy} getOptionLabel={label}
            onChange={(_, value) => setFeature(value)}
            renderInput={(params) => <TextField {...params} label="Feature" />} />
          <Autocomplete multiple disableCloseOnSelect options={operations.data} value={picked} disabled={busy}
            getOptionLabel={label} onChange={(_, value) => setPicked(value)}
            renderInput={(params) => <TextField {...params} label="Operations" />} />
          <Button variant="outlined" disabled={busy || !feature || !picked.length} onClick={add}
            sx={{ minHeight: 48 }}>
            Add to draft
          </Button>
          <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
            {entries.map((entry) => (
              <Chip key={key(entry)} label={key(entry)} disabled={busy}
                onDelete={() => setEntries(entries.filter((other) => key(other) !== key(entry)))} />
            ))}
          </Stack>
          <TextField label="Reason" required multiline disabled={busy} value={reason}
            slotProps={{ htmlInput: { maxLength: 200 } }} onChange={(event) => setReason(event.target.value)} />
          <Button type="submit" variant="contained" disabled={!ready} sx={{ minHeight: 48 }}>Save draft</Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
