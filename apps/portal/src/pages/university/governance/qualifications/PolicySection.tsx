import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import { FieldsDialog, type Field, type FieldValues } from '@/components/governed/FieldsDialog';
import { lines, toIso } from '@/components/governed/inputs';
import { currentPolicy, drafts, send, type FamilyId, type PolicyDraft } from './api';
import { LoadProblem } from './LoadProblem';

const EVIDENCE: readonly Field[] = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence', label: 'Evidence references', multiline: true, helper: 'One per line' },
];
const DRAFT: readonly Field[] = [
  { name: 'codes', label: 'Codes', multiline: true, helper: 'One per line' },
  { name: 'effective_from', label: 'Effective from', type: 'datetime' },
  { name: 'effective_to', label: 'Effective to', type: 'datetime' },
  ...EVIDENCE,
];

type Act = { kind: 'draft' } | { kind: 'publish'; draft: PolicyDraft };

/** The codes in force for one programme, and the drafts a second person publishes. */
export function PolicySection({ family, programmeId }: { family: FamilyId; programmeId: string }) {
  const [act, setAct] = useState<Act | null>(null);
  const queryKey = ['qualification-policy', family, programmeId];
  const state = useQuery({
    queryKey,
    refetchOnMount: 'always',
    retry: false,
    queryFn: async () => ({
      current: await currentPolicy(family, programmeId),
      page: await drafts(family, programmeId),
    }),
  });
  if (state.isPending) return <CircularProgress aria-label="Loading" />;
  if (state.isError) return <LoadProblem error={state.error} retry={() => void state.refetch()} />;
  const { current, page } = state.data;
  const submit = (v: FieldValues, intentId: string) => {
    const record = { intent_id: intentId, reason: v.reason, evidence: lines(v.evidence) };
    return act?.kind === 'publish'
      ? send(family, 'publications', { ...record, draft_id: act.draft.id })
      : send(family, 'drafts', {
          ...record,
          programme_id: programmeId,
          base_id: page.head_id,
          codes: lines(v.codes),
          effective_from: toIso(v.effective_from),
          effective_to: toIso(v.effective_to),
        });
  };
  return (
    <Stack spacing={2}>
      <Card variant="outlined">
        <CardContent>
          <Typography variant="subtitle1" component="h2">
            {current ? `Codes in force (version ${current.version})` : 'No codes are in force.'}
          </Typography>
          {current && <Typography variant="body2">{current.codes.join(', ')}</Typography>}
        </CardContent>
        <CardActions>
          <Button sx={{ minHeight: 48 }} onClick={() => setAct({ kind: 'draft' })}>
            Draft codes
          </Button>
        </CardActions>
      </Card>
      {page.data.map((draft) => (
        <Card key={draft.id} variant="outlined">
          <CardContent>
            <Typography variant="subtitle2">
              Draft version {draft.version}: {draft.effective_from.slice(0, 10)} to{' '}
              {draft.effective_to.slice(0, 10)}
            </Typography>
            <Typography variant="body2">{draft.codes.join(', ')}</Typography>
            <Typography variant="body2">{draft.reason}</Typography>
          </CardContent>
          <CardActions>
            {draft.publishable && !state.isFetching ? (
              <Button sx={{ minHeight: 48 }} onClick={() => setAct({ kind: 'publish', draft })}>
                Publish
              </Button>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {draft.drafted_by_you
                  ? 'A second person must publish your draft.'
                  : 'This draft can no longer be published.'}
              </Typography>
            )}
          </CardActions>
        </Card>
      ))}
      {page.next_cursor !== null && (
        <Alert severity="info">Only the newest drafts are shown.</Alert>
      )}
      {act && (
        <FieldsDialog
          title={act.kind === 'draft' ? 'Draft codes' : 'Publish codes'}
          submitLabel={act.kind === 'draft' ? 'Save draft' : 'Publish'}
          fields={act.kind === 'draft' ? DRAFT : EVIDENCE}
          onClose={() => setAct(null)}
          onSubmit={submit}
          invalidate={queryKey}
        />
      )}
    </Stack>
  );
}
