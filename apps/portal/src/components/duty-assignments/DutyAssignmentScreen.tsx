/**
 * One duty-assignment screen for the person the school named: history (server
 * pages) and one decision form. The server decides who may act. Online only.
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { decideAssignment, fetchAssignmentPage, type AssignmentArea } from '@/lib/api/duty-assignments';
import { DecisionForm } from './DecisionForm';
import { AssignmentHistory } from './AssignmentHistory';
import { AREAS, EMPTY_DRAFT, decisionBody, draftFrom, refusalText, type Draft } from './duty-assignment-model';
import { useIntentBook } from './use-intent-book';

function SchoolDuties({ area, schoolId }: { area: AssignmentArea; schoolId: string }) {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const intents = useIntentBook();
  const history = useInfiniteQuery({
    queryKey: ['duty-assignments', 'history', area, schoolId],
    queryFn: ({ pageParam }) => fetchAssignmentPage(area, schoolId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

  const submit = async () => {
    const body = decisionBody(area, draft);
    if (!body || saving) return;
    if (!navigator.onLine) {
      setError("You're offline. Nothing was saved. Reconnect and try again.");
      return;
    }
    const key = JSON.stringify([schoolId, body]);
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await decideAssignment(area, schoolId, body, intents.intentFor(key));
      intents.done(key);
      setDraft(EMPTY_DRAFT);
      setSaved(true);
      void history.refetch();
    } catch (cause) {
      setError(refusalText(cause));
    } finally {
      setSaving(false);
    }
  };

  const rows = history.data?.pages.flatMap((page) => page.rows) ?? [];

  return (
    <>
      {saved ? <Alert severity="success">Decision saved.</Alert> : null}
      <DecisionForm area={area} schoolId={schoolId} draft={draft} saving={saving} error={error}
        onChange={(next) => { setSaved(false); setDraft(next); }}
        onSubmit={() => void submit()}
        onCancel={() => { setDraft(EMPTY_DRAFT); setError(null); }} />
      <Divider />
      <Typography variant="h6" component="h2">History</Typography>
      {history.isLoading ? (
        <CircularProgress aria-label="Loading history" />
      ) : history.isError ? (
        <Alert severity="error" role="alert" action={
          <Button onClick={() => void history.refetch()} sx={{ minHeight: 48 }}>Try again</Button>
        }>
          Could not load the history.
        </Alert>
      ) : (
        <>
          <AssignmentHistory rows={rows}
            onAct={(row, action) => { setSaved(false); setError(null); setDraft(draftFrom(row, action)); }} />
          {history.hasNextPage ? (
            <Button onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage} sx={{ minHeight: 48 }}>
              Show more
            </Button>
          ) : null}
        </>
      )}
    </>
  );
}

export function DutyAssignmentScreen({ area }: { area: AssignmentArea }) {
  const { getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId() ?? '';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, paddingInline: { xs: 1, md: 2 }, maxWidth: 720 }}>
      <Box>
        <Typography variant="h4" component="h1">{AREAS[area].title}</Typography>
        <Typography color="text.secondary">{AREAS[area].intro}</Typography>
      </Box>
      {schoolId ? (
        // A change of school starts the form and its intents afresh.
        <SchoolDuties key={schoolId} area={area} schoolId={schoolId} />
      ) : (
        <Alert severity="info">Your account is not linked to one school, so there is nothing to decide here.</Alert>
      )}
    </Box>
  );
}
