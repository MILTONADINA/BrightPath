import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { RefusalNotice } from '@/components/governed/refusal';
import { LeaveScreen, type LeaveScreenContext } from './LeaveScreen';
import { PolicyDraftDialog } from './PolicyDraftDialog';
import { publishPolicy, readPolicy, type LeaveKind } from './schoolLeaveApi';

const DRAFT = 'employment.leave.policy.draft';
const PUBLISH = 'employment.leave.policy.publish';

function Kinds({ kinds }: { kinds: LeaveKind[] }) {
  return (
    <>
      {kinds.map((k) => (
        <Typography key={k.code}>
          {k.code}: {k.days_per_year} days a year, {k.notice_days} days notice
          {k.half_days_allowed ? ', half days allowed' : ''}
        </Typography>
      ))}
    </>
  );
}

function Policy({ scope, may }: LeaveScreenContext) {
  const client = useQueryClient();
  const key = ['school-leave-policy', scope];
  const query = useQuery({ queryKey: key, queryFn: readPolicy, retry: false, gcTime: 0 });
  const [drafting, setDrafting] = useState(false);
  const intents = useRef(new Map<string, string>());
  const sending = useRef(false);
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const publish = useMutation({
    retry: false,
    mutationFn: (draft: { id: string; revision: number }) => {
      const content = `${draft.id}:${draft.revision}`;
      const intent = intents.current.get(content) ?? crypto.randomUUID();
      intents.current.set(content, intent);
      return publishPolicy({ draft_id: draft.id, revision: draft.revision }, intent);
    },
    onSettled: () => {
      sending.current = false;
      return refresh();
    },
  });
  if (query.isError) return <RefusalNotice error={query.error} />;
  if (query.isPending) return <CircularProgress aria-label="Loading" />;
  const { published, draft } = query.data;
  return (
    <Stack spacing={2}>
      {published ? (
        <section>
          <Typography variant="h6" component="h2">
            Published version {published.version}, from {published.effective_from}
          </Typography>
          <Kinds kinds={published.kinds} />
        </section>
      ) : (
        <Alert severity="info">
          No leave policy is published, so staff cannot ask for leave yet.
        </Alert>
      )}
      {draft && (
        <section>
          <Typography variant="h6" component="h2">
            Draft {draft.revision}, from {draft.effective_from}
          </Typography>
          <Kinds kinds={draft.kinds} />
          {draft.drafted_by_you ? (
            <Typography color="text.secondary">
              Another person must publish a draft you worked on.
            </Typography>
          ) : (
            may(PUBLISH) && (
              <Button
                variant="contained"
                disabled={publish.isPending}
                onClick={() => {
                  if (sending.current) return;
                  sending.current = true;
                  publish.mutate(draft);
                }}
              >
                Publish draft
              </Button>
            )
          )}
        </section>
      )}
      {publish.isError && <RefusalNotice error={publish.error} />}
      {may(DRAFT) && <Button onClick={() => setDrafting(true)}>Draft a new policy</Button>}
      {drafting && (
        <PolicyDraftDialog
          intents={intents.current}
          onClose={() => setDrafting(false)}
          onSaved={refresh}
        />
      )}
    </Stack>
  );
}

export default function LeavePolicyPage() {
  return (
    <LeaveScreen title="School leave policy" needs={[DRAFT, PUBLISH]}>
      {(context) => <Policy {...context} />}
    </LeaveScreen>
  );
}
