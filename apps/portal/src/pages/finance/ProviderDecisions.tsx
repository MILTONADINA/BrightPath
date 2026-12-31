import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import { ProviderDecisionDraftForm } from './ProviderDecisionDraftForm';
import { providerDecisionsApi as api, type Terms } from './providerDecisionsApi';

export default function ProviderDecisions() {
  const [draftsAfter, setDraftsAfter] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const options = { retry: false, gcTime: 0 } as const;
  const schools = useQuery({ ...options, queryKey: ['provider-decision-schools'], queryFn: api.schools });
  const drafts = useQuery({ ...options, queryKey: ['provider-decision-drafts', draftsAfter], queryFn: () => api.drafts(draftsAfter) });
  const decisions = useQuery({ ...options, queryKey: ['provider-decisions', after], queryFn: () => api.decisions(after) });
  const act = useMutation({
    mutationFn: (send: () => Promise<unknown>) => send(),
    retry: false,
    onSuccess: () => Promise.all([drafts.refetch(), decisions.refetch()]),
  });
  const failed = schools.isError || drafts.isError || decisions.isError;
  const describe = (row: Terms) => (
    <>
      <Typography component="h3" variant="subtitle1">
        {schools.data?.find((school) => school.id === row.organization_id)?.name ?? 'Another school'} · {row.operation} · {row.provider} {row.product_version}
      </Typography>
      <Typography>{row.environment} · {row.country} · {row.currency} · {row.account_ref}</Typography>
      <Typography>{row.valid_from} to {row.valid_to}</Typography>
    </>
  );
  const card = { border: 1, borderColor: 'divider', p: 2 };
  return (
    <DashboardLayout>
      <Stack spacing={2} sx={{ p: 3, maxWidth: 860 }}>
        <Typography variant="h5" component="h1">Payment provider decisions</Typography>
        <Typography>Without a current publication the operation is refused. Publishing records a decision only. It does not contact a provider or move money.</Typography>
        {failed && <Alert severity="error">Decisions unavailable. Check school access and second factor.</Alert>}
        {act.isError && <Alert severity="error">Change not confirmed. Refresh and check your access.</Alert>}
        {act.isSuccess && <Alert severity="success">Decision recorded.</Alert>}
        <Typography variant="h6" component="h2">Drafts</Typography>
        {drafts.data && !drafts.data.items.some((d) => !d.published_at) && <Typography>No open drafts on this page.</Typography>}
        {drafts.data?.items.filter((d) => !d.published_at).map((draft) => (
          <Stack key={draft.id} component="article" spacing={1} sx={card}>
            {describe(draft)}
            <Typography>Drafted by {draft.drafter_name ?? 'a person with no recorded name'} on {draft.created_at}</Typography>
            <Typography sx={{ wordBreak: 'break-all' }}>Contract evidence digest (SHA-256): {draft.evidence_digest}</Typography>
            {draft.drafted_by_me
              ? <Typography>A different named publisher must publish your draft.</Typography>
              : <Button disabled={act.isPending} onClick={() => act.mutate(() => api.publish(draft.id))}>Publish decision</Button>}
          </Stack>
        ))}
        {draftsAfter && <Button onClick={() => setDraftsAfter(null)}>First drafts</Button>}
        {drafts.data?.next_cursor && <Button onClick={() => setDraftsAfter(drafts.data.next_cursor)}>More drafts</Button>}
        <Typography variant="h6" component="h2">Published decisions</Typography>
        {decisions.data && !decisions.data.items.length && <Typography>No published decisions.</Typography>}
        {decisions.data?.items.map((decision) => (
          <Stack key={decision.id} component="article" spacing={1} sx={card}>
            {describe(decision)}
            {decision.revoked_at ? (
              <Typography>Revoked {decision.revoked_at}. Reason: {decision.revocation_reason}</Typography>
            ) : (
              <>
                <TextField
                  label="Revocation reason" value={reasons[decision.id] ?? ''}
                  onChange={(e) => setReasons({ ...reasons, [decision.id]: e.target.value })}
                />
                <Button
                  color="error" disabled={act.isPending || !reasons[decision.id]?.trim()}
                  onClick={() => act.mutate(() => api.revoke(decision.id, reasons[decision.id]))}
                >
                  Revoke
                </Button>
              </>
            )}
          </Stack>
        ))}
        {after && <Button onClick={() => setAfter(null)}>First page</Button>}
        {decisions.data?.next_cursor && <Button onClick={() => setAfter(decisions.data.next_cursor)}>Next page</Button>}
        {schools.data && <ProviderDecisionDraftForm schools={schools.data} busy={act.isPending} onDraft={(body, done) => act.mutate(() => api.draft(body), { onSuccess: done })} />}
      </Stack>
    </DashboardLayout>
  );
}
