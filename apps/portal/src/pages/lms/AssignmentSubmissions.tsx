/**
 * Assignment Submissions (grader) — Feature 64 US-64.3.
 * Scoped, cursor-paginated grader attempt list (GET /assignments/:id/attempts) with
 * lateness and file-state chips, exact-decimal mark entry
 * through the journey result route (each save is a new result version), Return/Publish
 * gated by the school review rule, and a history drawer of superseding versions.
 * The legacy POST /assignments/submissions/:id/grade path is no longer used here.
 * Online-only (LB-18): offline shows an explicit state and saves nothing.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { PageHeader } from '@/components/shared/PageHeader';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { type JourneyGraderAttempt, useJourneyAttempts } from '@/hooks/queries/useLmsAssignmentJourney';
import { GraderAttemptTable, learnerLabel } from '@/components/lms/assignment-journey/GraderAttemptTable';
import { ResultEntryDialog } from '@/components/lms/assignment-journey/ResultEntryDialog';
import { ResultHistoryDrawer } from '@/components/lms/assignment-journey/ResultHistoryDrawer';
import {
  JourneyEmptyState,
  JourneyErrorNotice,
  JourneyLoadingSkeleton,
  JourneyOfflineNotice,
} from '@/components/lms/assignment-journey/JourneyStateNotice';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AssignmentSubmissions() {
  const online = useOnlineStatus();
  const [assignmentId, setAssignmentId] = useState('');
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [entryFor, setEntryFor] = useState<JourneyGraderAttempt | null>(null);
  const [historyFor, setHistoryFor] = useState<JourneyGraderAttempt | null>(null);
  const trimmedId = assignmentId.trim();
  const validId = UUID.test(trimmedId);
  const cursor = cursors[cursors.length - 1];
  const { data, isLoading, error, refetch } = useJourneyAttempts(online && validId ? trimmedId : '', cursor);

  const rows = data?.data ?? [];
  const nextCursor = data?.nextCursor ?? null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Assignment Submissions" description="Review submissions and record results" />

      {!online && <JourneyOfflineNotice />}

      <TextField
        label="Assignment ID"
        value={assignmentId}
        onChange={(e) => { setAssignmentId(e.target.value); setCursors([undefined]); }}
        placeholder="Enter an assignment ID to view submissions"
        error={Boolean(trimmedId) && !validId}
        helperText={trimmedId && !validId ? 'Enter a complete assignment ID.' : undefined}
        sx={{ maxWidth: '28rem' }}
      />

      {!validId && (
        <JourneyEmptyState message="Enter an assignment ID" detail="Submissions for that assignment appear here." />
      )}

      {validId && online && (
        <Card variant="outlined">
          <CardHeader
            title="Submissions"
            subheader={isLoading ? 'Loading…' : `${rows.length} attempt${rows.length === 1 ? '' : 's'} on this page`}
          />
          <CardContent>
            {isLoading && <JourneyLoadingSkeleton label="Loading submissions" />}
            {!isLoading && error && (
              <JourneyErrorNotice
                error={error}
                onRetry={() => void refetch()}
                fallbackTitle="Could not load submissions"
                copy={{ notFound: 'No assignment you can mark has this ID.' }}
              />
            )}
            {!isLoading && !error && rows.length === 0 && <JourneyEmptyState message="No submissions yet" />}
            {!isLoading && !error && rows.length > 0 && (
              <GraderAttemptTable rows={rows} onMark={setEntryFor} onHistory={setHistoryFor} />
            )}
            {(cursors.length > 1 || nextCursor) && (
              <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: 1 }}>
                <Button size="small" disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))}>
                  Previous
                </Button>
                <Button size="small" disabled={!nextCursor} onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}>
                  Next
                </Button>
              </Stack>
            )}
          </CardContent>
        </Card>
      )}

      {entryFor && (
        <ResultEntryDialog
          open
          attemptId={entryFor.attemptId}
          learnerName={learnerLabel(entryFor)}
          maxScore={entryFor.maxScore}
          onClose={() => setEntryFor(null)}
        />
      )}
      <ResultHistoryDrawer
        open={Boolean(historyFor)}
        attemptId={historyFor?.attemptId ?? null}
        learnerName={historyFor ? learnerLabel(historyFor) : undefined}
        maxScore={historyFor?.maxScore}
        onClose={() => setHistoryFor(null)}
      />
    </Box>
  );
}
