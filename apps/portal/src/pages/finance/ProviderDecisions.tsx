import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import { backendApi } from '@/lib/api/backend-api-client';

const path = '/finance/provider-decisions';
interface Decision {
  id: string;
  operation: string;
  provider: string;
  product_version: string;
  country: string;
  currency: string;
  environment: string;
  valid_from: string;
  valid_until: string;
  reason: string;
  evidence: string;
  version: number;
  state: string;
  allowed: boolean;
  drafted_by_me: boolean;
}
interface Page {
  items: Decision[];
  next_cursor: string | null;
  can_publish: boolean;
  can_draft: boolean;
}
const fields = [
  ['provider', 'Provider name'], ['product_version', 'Product and version'],
  ['country', 'Country (two uppercase letters)'], ['currency', 'Currency (three uppercase letters)'],
  ['evidence', 'Contract evidence and provenance'], ['reason', 'Reason for decision'],
];

export default function ProviderDecisions() {
  const [after, setAfter] = useState<string | null>(null);
  const intent = useRef('');
  const query = useQuery({
    queryKey: ['provider-decisions', after],
    queryFn: async () => (await backendApi.get<Page>(path, {params: {limit: 25, ...(after ? {after} : {})}})).data,
    retry: false, gcTime: 0,
  });
  const act = useMutation({
    mutationFn: (send: () => Promise<unknown>) => send(), retry: false,
    onSuccess: async () => { setAfter(null); await query.refetch(); },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    intent.current ||= crypto.randomUUID();
    const draft = {
      ...values, intent_id: intent.current, allowed: values.allowed === 'allow',
      valid_from: new Date(String(values.valid_from)).toISOString(),
      valid_until: new Date(String(values.valid_until)).toISOString(),
    };
    act.mutate(() => backendApi.post(path, draft, {headers:{'Idempotency-Key':draft.intent_id}}), {
      onSuccess: () => { form.reset(); intent.current = ''; },
    });
  };
  const page = query.data;
  return <DashboardLayout>
    <Stack spacing={2} sx={{p: 3, maxWidth: 860}}>
      <Typography variant="h5" component="h1">Payment provider decisions</Typography>
      <Typography>Without a current publication the operation is refused. Publishing records a decision only. It does not activate or contact a provider or move money.</Typography>
      {query.isPending && <Typography role="status">Loading decisions…</Typography>}
      {query.isError && <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>Decisions unavailable. Check school access and second factor.</Alert>}
      {act.isError && <Alert severity="error">Change not confirmed. Refresh and check the latest version and your access.</Alert>}
      {act.isSuccess && <Alert severity="success">Decision recorded.</Alert>}
      {page && !query.isError && <>
        {!page.items.length && <Typography>No decisions on this page.</Typography>}
        {page.items.map(item => <Stack key={item.id} component="article" spacing={1} sx={{border: 1, borderColor: 'divider', p: 2}}>
          <Typography component="h2" variant="h6">{item.operation} · {item.provider} {item.product_version} · v{item.version} ({item.state})</Typography>
          <Typography>{item.allowed ? 'Allow' : 'Refuse'} · {item.environment} · {item.country} · {item.currency}</Typography>
          <Typography>{item.valid_from} to {item.valid_until}</Typography>
          <Typography>Reason: {item.reason} · Evidence: {item.evidence}</Typography>
          {item.state === 'draft' && (page.can_publish && !item.drafted_by_me ?
            <Button disabled={act.isPending} onClick={() => act.mutate(() => backendApi.post(`${path}/publications`, {draft_id:item.id}))}>Publish decision</Button>
            : <Typography>A different named publisher is required. Ask your school to name one if needed.</Typography>)}
        </Stack>)}
        {after && <Button onClick={() => setAfter(null)}>First page</Button>}
        {page.next_cursor && <Button onClick={() => setAfter(page.next_cursor)}>Next page</Button>}
        {page.can_draft && <Stack component="form" spacing={2} onSubmit={submit} onChange={() => {intent.current = '';}}>
          <Typography variant="h6" component="h2">Draft a new version</Typography>
          <Typography>Enter no credentials or personal information.</Typography>
          <TextField required select label="Operation" name="operation" defaultValue="">
            {['COLLECTION','REFUND','PAYOUT','MANDATE','TOKENIZE','PROMPT'].map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
          </TextField>
          {fields.map(([name,label]) => <TextField required name={name} key={name} label={label} />)}
          <TextField required select name="environment" label="Environment" defaultValue="">
            <MenuItem value="sandbox">Sandbox</MenuItem><MenuItem value="live">Live</MenuItem>
          </TextField>
          <TextField required select name="allowed" label="Decision" defaultValue="">
            <MenuItem value="allow">Allow</MenuItem><MenuItem value="refuse">Refuse</MenuItem>
          </TextField>
          {['valid_from','valid_until'].map(name => <TextField key={name} required name={name} type="datetime-local" slotProps={{inputLabel:{shrink:true}}} label={name === 'valid_from' ? 'Start (local time)' : 'End (local time)'} />)}
          <Button disabled={act.isPending} type="submit">Save draft</Button>
        </Stack>}
      </>}
    </Stack>
  </DashboardLayout>;
}
