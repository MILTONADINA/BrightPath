import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, CardContent, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listChoices, planError, type ChoiceKind, type Draft } from '@/lib/api/plan-features';

interface Props {
  operator: string;
  busy: boolean;
  submit: (draft: Draft) => Promise<boolean>;
}

function Choice({ kind, operator, value, choose, busy }: {
  kind: ChoiceKind; operator: string; value: string; choose: (value: string) => void; busy: boolean;
}) {
  const query = useInfiniteQuery({
    queryKey: ['plan-choices', operator, kind],
    initialPageParam: '',
    queryFn: ({ pageParam }) => listChoices(kind, pageParam || undefined),
    getNextPageParam: page => page.next_cursor,
    retry: false,
    gcTime: 0,
  });
  const options = query.data?.pages.flatMap(page => page.items) ?? [];
  if (query.isPending) return <Typography role="status">Loading {kind} choices…</Typography>;
  if (query.isError) return (
    <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
      {planError(query.error)}
    </Alert>
  );
  if (!options.length) return (
    <Alert severity="info">
      {kind === 'feature'
        ? 'No features are published yet. Platform operators publish them on the Feature catalogue screen.'
        : 'No active plan choices are available.'}
    </Alert>
  );
  return (
    <Stack spacing={1}>
      <TextField select required disabled={busy} label={kind === 'plan' ? 'Plan' : 'Feature'}
        value={options.some(item => item.value === value) ? value : ''}
        onChange={event => choose(event.target.value)}>
        {options.map(item => (
          <MenuItem key={item.value} value={item.value}>{item.name} ({item.value})</MenuItem>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button disabled={query.isFetching || busy} onClick={() => void query.fetchNextPage()}>Load more {kind} choices</Button>
      )}
    </Stack>
  );
}

export function PlanFeatureDraft({ operator, busy, submit }: Props) {
  const [plan, setPlan] = useState('');
  const [feature, setFeature] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [limit, setLimit] = useState('');
  const [when, setWhen] = useState('');
  const [reason, setReason] = useState('');
  const ready = plan && feature && when && reason.trim() && !busy;

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const saved = await submit({
      plan_tier: plan, feature_key: feature, is_enabled: enabled,
      limit_value: limit === '' ? null : Number(limit),
      effective_at: new Date(when).toISOString(), reason: reason.trim(),
    });
    if (saved) {
      setPlan(''); setFeature(''); setEnabled(false); setLimit(''); setWhen(''); setReason('');
    }
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={(event) => void send(event)}>
          <Typography variant="h6" component="h2">Draft a change</Typography>
          <Choice kind="plan" operator={operator} value={plan} choose={setPlan} busy={busy} />
          <Choice kind="feature" operator={operator} value={feature} choose={setFeature} busy={busy} />
          <FormControlLabel label={enabled ? 'Feature on' : 'Feature off'} control={
            <Switch checked={enabled} disabled={busy} onChange={(_, checked) => setEnabled(checked)} />
          } />
          <TextField label="Limit (optional)" type="number" disabled={busy} value={limit}
            slotProps={{ htmlInput: { min: 0, max: 2147483647, step: 1 } }} onChange={event => setLimit(event.target.value)} />
          <TextField label="Effective time (local)" type="datetime-local" required disabled={busy}
            slotProps={{ inputLabel: { shrink: true } }} value={when} onChange={event => setWhen(event.target.value)}
            helperText="Choose a future time. Another operator must publish before then." />
          <TextField label="Reason" multiline required disabled={busy} value={reason}
            slotProps={{ htmlInput: { maxLength: 500 } }} onChange={event => setReason(event.target.value)} />
          <Button type="submit" variant="contained" disabled={!ready}>Save draft</Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
