/**
 * One duty-assignment screen for the school-named approver: history (server
 * pages) and one decision form. The server decides who may act. Online only.
 */
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useAttemptIntent } from '@/components/boarding/custody/use-attempt-intent';
import { intentHeaders, classifyCustodyError } from '@/components/boarding/custody/custody-request';
import { useCustodyDormitories } from '@/hooks/useBoarding/use-custody-dashboard';
import {
  decideAssignment,
  fetchAssignmentPage,
  fetchEmploymentOptions,
  fetchStaffOptions,
  type AssignmentArea,
} from '@/lib/api/duty-assignments';
import { useOptions } from './OptionSelect';
import { DecisionForm } from './DecisionForm';
import { AssignmentHistory } from './AssignmentHistory';
import { AREAS, EMPTY_DRAFT, decisionBody, draftFrom, refusalText, type Draft } from './duty-assignment-model';

export function DutyAssignmentScreen({ area }: { area: AssignmentArea }) {
  const { getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId() ?? '';
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const attempt = useAttemptIntent();
  const dormitories = useCustodyDormitories(area !== 'hr');
  const people = useOptions(
    [area === 'hr' ? 'employment' : 'staff', area, schoolId],
    () => (area === 'hr' ? fetchEmploymentOptions(schoolId) : fetchStaffOptions(area, schoolId)),
    schoolId !== '',
  );
  const history = useInfiniteQuery({
    queryKey: ['duty-assignments', 'history', area, schoolId],
    queryFn: ({ pageParam }) => fetchAssignmentPage(area, schoolId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: schoolId !== '',
    retry: false,
  });

  if (!schoolId) {
    return <Alert severity="info">Your account is not linked to one school, so there is nothing to decide here.</Alert>;
  }

  const submit = async () => {
    const body = decisionBody(area, draft);
    if (!body || saving) return;
    if (!navigator.onLine) {
      setError("You're offline. Nothing was saved. Reconnect and try again.");
      return;
    }
    const intent = attempt.intentFor(JSON.stringify(body));
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await decideAssignment(area, schoolId, { ...body, intent_id: intent.intentId }, intentHeaders(intent));
      attempt.clear();
      setDraft(EMPTY_DRAFT);
      setSaved(true);
      void history.refetch();
    } catch (cause) {
      if (classifyCustodyError(cause).kind !== 'not_confirmed') attempt.clear();
      setError(refusalText(cause));
    } finally {
      setSaving(false);
    }
  };

  const rows = history.data?.pages.flatMap((page) => page.rows) ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, paddingInline: { xs: 1, md: 2 }, maxWidth: 720 }}>
      <Box>
        <Typography variant="h4" component="h1">
          {AREAS[area].title}
        </Typography>
        <Typography color="text.secondary">{AREAS[area].intro}</Typography>
        {/* The boarding overview never links to welfare (BP-BOARDING-WELFARE-001): the way in is here. */}
        {area === 'placement' ? (
          <Button component={RouterLink} to="/boarding/welfare-assignments" sx={{ minHeight: 48 }}>
            Welfare duty assignments
          </Button>
        ) : null}
      </Box>
      {saved ? <Alert severity="success">Decision saved.</Alert> : null}
      <DecisionForm area={area} draft={draft} people={people} saving={saving} error={error}
        onChange={(next) => { setSaved(false); setDraft(next); }}
        onSubmit={() => void submit()}
        onCancel={() => { setDraft(EMPTY_DRAFT); setError(null); }} />
      <Divider />
      <Typography variant="h6" component="h2">
        History
      </Typography>
      {history.isLoading ? (
        <CircularProgress aria-label="Loading history" />
      ) : history.isError ? (
        <Alert severity="error" role="alert" action={
          <Button onClick={() => void history.refetch()} sx={{ minHeight: 48 }}>Try again</Button>
        }>
          {classifyCustodyError(history.error).kind === 'refused' || classifyCustodyError(history.error).kind === 'denied'
            ? refusalText(history.error)
            : 'Could not load. Try again.'}
        </Alert>
      ) : (
        <>
          <AssignmentHistory rows={rows} people={people.data ?? []} dormitories={dormitories.data ?? []}
            onAct={(row, action) => { setSaved(false); setError(null); setDraft(draftFrom(row, action)); }} />
          {history.hasNextPage ? (
            <Button onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage} sx={{ minHeight: 48 }}>
              Show more
            </Button>
          ) : null}
        </>
      )}
    </Box>
  );
}
