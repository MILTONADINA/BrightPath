import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardActions, CardContent, CircularProgress, Stack, Typography } from '@mui/material';
import { currentPolicy, failureText, policyDrafts, sendPolicy, type PolicyDraft } from './api';
import { lines, type Family, type Field, type FieldValues } from './families';
import { PolicyDialog } from './PolicyDialog';

const EVIDENCE: readonly Field[] = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence', label: 'Evidence references', multiline: true, helper: 'One per line' },
];
const DATES: readonly Field[] = [
  { name: 'effective_from', label: 'Effective from', type: 'date' },
  { name: 'effective_to', label: 'Effective to', type: 'date' },
];
/** The server takes whole days, from midnight UTC. */
const day = (value: string) => `${value}T00:00:00.000Z`;
const describe = (values: Record<string, unknown>) =>
  Object.entries(values).map(([name, value]) => (
    <Typography key={name} variant="body2">
      {name.replace(/_/g, ' ')}: {typeof value === 'object' ? JSON.stringify(value) : String(value)}
    </Typography>
  ));

type Act = { kind: 'draft' } | { kind: 'withdraw' } | { kind: 'publish'; draft: PolicyDraft };
const TITLES = { draft: 'Draft a version', publish: 'Publish', withdraw: 'Withdraw' } as const;

/** One family's policy in force and the drafts another person can publish. */
export function PolicyPanel({ id, family, programmeKey }: { id: string; family: Family; programmeKey: string }) {
  const client = useQueryClient();
  const [act, setAct] = useState<Act | null>(null);
  const queryKey = ['registration-policy', id, programmeKey];
  const state = useQuery({
    queryKey,
    retry: false,
    queryFn: async () => ({
      current: await currentPolicy(id, programmeKey),
      drafts: await policyDrafts(id, programmeKey),
    }),
  });
  if (state.isPending) return <CircularProgress aria-label="Loading" />;
  if (state.isError) {
    return (
      <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={() => { void state.refetch(); }}>Retry</Button>}>
        {failureText(state.error, 'Could not load. Try again.')}
      </Alert>
    );
  }
  const { current, drafts } = state.data;
  const send = async (v: FieldValues, intentId: string) => {
    if (!act) return;
    const record = {
      programme_key: programmeKey, base_id: drafts.head_id, intent_id: intentId,
      reason: v.reason, evidence: lines(v.evidence),
    };
    if (act.kind === 'draft') {
      await sendPolicy(id, 'drafts', {
        ...record, effective_from: day(v.effective_from), effective_to: day(v.effective_to), values: family.values(v),
      });
    } else if (act.kind === 'publish') {
      await sendPolicy(id, 'publications', { ...record, draft_id: act.draft.id });
    } else {
      await sendPolicy(id, 'withdrawals', { ...record, draft_id: drafts.head_id });
    }
    await client.invalidateQueries({ queryKey });
  };
  return (
    <Stack spacing={2}>
      <Card variant="outlined">
        <CardContent>
          {current ? (
            <Box>
              <Typography variant="subtitle1" component="h2">In force: version {current.version}</Typography>
              {describe(current.values)}
            </Box>
          ) : (
            <Typography color="text.secondary">No policy is in force.</Typography>
          )}
        </CardContent>
        <CardActions>
          <Button sx={{ minHeight: 48 }} onClick={() => setAct({ kind: 'draft' })}>Draft a version</Button>
          {drafts.head_state === 'published' && (
            <Button sx={{ minHeight: 48 }} onClick={() => setAct({ kind: 'withdraw' })}>Withdraw latest publication</Button>
          )}
        </CardActions>
      </Card>
      <Typography variant="subtitle1" component="h2">Drafts waiting to be published</Typography>
      {drafts.data.length === 0 && <Typography color="text.secondary">No drafts are waiting.</Typography>}
      {drafts.data.map((draft) => (
        <Card key={draft.id} variant="outlined">
          <CardContent>
            <Typography variant="subtitle2">
              Version {draft.version}: {draft.effective_from.slice(0, 10)} to {draft.effective_to.slice(0, 10)}
            </Typography>
            <Typography variant="body2">{draft.reason}</Typography>
            {describe(draft.values)}
          </CardContent>
          <CardActions>
            {draft.drafted_by_you ? (
              <Typography variant="body2" color="text.secondary">A second person must publish your draft.</Typography>
            ) : (
              <Button sx={{ minHeight: 48 }} onClick={() => setAct({ kind: 'publish', draft })}>Publish</Button>
            )}
          </CardActions>
        </Card>
      ))}
      {drafts.next_cursor !== null && <Alert severity="info">Only the newest drafts are shown.</Alert>}
      {act && (
        <PolicyDialog
          title={TITLES[act.kind]}
          fields={act.kind === 'draft' ? [...family.fields, ...DATES, ...EVIDENCE] : EVIDENCE}
          onClose={() => setAct(null)}
          onSubmit={send}
        />
      )}
    </Stack>
  );
}
