/** The drafts of the acting school; only the newest is offered, never your own. */
import { useRef } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  fetchPolicyDrafts,
  publishConductPolicy,
  type ConductPolicyDraftRow,
} from '@/lib/api/disciplinary/conduct-authority';
import { AuthorityReadError } from './AuthorityFrame';
import { COPY, formatDay, policyErrorText } from './authority-copy';

const describe = (row: ConductPolicyDraftRow) =>
  `${row.jurisdiction}, in force from ${formatDay(row.effective_from, '')}`;

function detail(row: ConductPolicyDraftRow): string {
  return [
    row.effective_until ? `Until ${formatDay(row.effective_until, '')}` : null,
    row.proof_standard ? `Proof standard: ${row.proof_standard}` : null,
    row.appeal_window_days ? `Appeal window: ${row.appeal_window_days} days` : null,
    row.aggregate_min_cell_size ? `Smallest group shown: ${row.aggregate_min_cell_size}` : null,
    row.allowed_outcome_types.length ? `Outcomes: ${row.allowed_outcome_types.join(', ')}` : null,
    row.published ? 'Published' : 'Waiting for a second person',
  ]
    .filter(Boolean)
    .join('. ');
}

export function PolicyDrafts({ schoolId }: { schoolId: string }) {
  const client = useQueryClient();
  const intents = useRef<Map<string, string>>(new Map());
  const query = useInfiniteQuery({
    queryKey: ['conduct-policy-drafts', schoolId],
    queryFn: ({ pageParam }) => fetchPolicyDrafts(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const publish = useMutation({
    mutationFn: async (row: ConductPolicyDraftRow) => {
      const key = `${row.id}:${row.version}`;
      const id = intents.current.get(key) ?? crypto.randomUUID();
      intents.current.set(key, id);
      await publishConductPolicy({
        intent_id: id,
        organization_id: schoolId,
        draft_id: row.id,
        expected_version: row.version,
      });
    },
    onSettled: () =>
      void client.invalidateQueries({ queryKey: ['conduct-policy-drafts', schoolId] }),
  });
  if (query.isPending) return <Skeleton variant="rounded" height={80} />;
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      <Typography component="h2" variant="h6">
        Drafts
      </Typography>
      {publish.isError && (
        <Alert severity="error" role="alert">
          {policyErrorText(publish.error)}
        </Alert>
      )}
      {publish.isSuccess && <Alert severity="success">Policy version published.</Alert>}
      {rows.length === 0 && <Typography role="status">No drafts yet.</Typography>}
      {rows.map((row) => (
        <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1">{describe(row)}</Typography>
          <Typography variant="body2" color="text.secondary">
            {detail(row)}
          </Typography>
          {row.may_publish && (
            <Button
              variant="contained"
              sx={{ mt: 1, minBlockSize: 48 }}
              disabled={publish.isPending}
              aria-label={`Publish: ${describe(row)}`}
              onClick={() => publish.mutate(row)}
            >
              Publish
            </Button>
          )}
        </Paper>
      ))}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minBlockSize: 48 }}>
          {COPY.more}
        </Button>
      )}
    </>
  );
}
