/**
 * Feature 64 grader workspace shared by the LMS and teacher submission pages (US-64.3,
 * US-64.4, FR-007). Lists the scoped, cursor-paginated journey attempts, records marks
 * through POST /assignments/submissions/:attemptId/results (SAVE / RETURN / PUBLISH with a
 * decimal-string score, via ResultEntryDialog), shows the result history, the lateness
 * facts with a typed review, and the extension grant. Staff never submit for learners and
 * nothing here uploads files. Online-only (LB-18): offline shows an explicit state.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Stack from '@mui/material/Stack';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { type JourneyGraderAttempt, useJourneyAttempts } from '@/hooks/queries/useLmsAssignmentJourney';
import { GraderAttemptTable, learnerLabel } from '@/components/lms/assignment-journey/GraderAttemptTable';
import { ResultEntryDialog } from '@/components/lms/assignment-journey/ResultEntryDialog';
import { ResultHistoryDrawer } from '@/components/lms/assignment-journey/ResultHistoryDrawer';
import { LatenessFactsDrawer } from '@/components/lms/assignment-journey/lateness/LatenessFactsDrawer';
import { ExtensionGrantDialog } from '@/components/lms/assignment-journey/lateness/ExtensionGrantDialog';
import {
  JourneyEmptyState,
  JourneyErrorNotice,
  JourneyLoadingSkeleton,
  JourneyOfflineNotice,
} from '@/components/lms/assignment-journey/JourneyStateNotice';

interface JourneyGraderWorkspaceProps {
  /** A validated assignment id, or '' when none is selected yet. */
  assignmentId: string;
  timeZone?: string;
}

export function JourneyGraderWorkspace({ assignmentId, timeZone }: JourneyGraderWorkspaceProps) {
  const online = useOnlineStatus();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [entryFor, setEntryFor] = useState<JourneyGraderAttempt | null>(null);
  const [historyFor, setHistoryFor] = useState<JourneyGraderAttempt | null>(null);
  const [latenessFor, setLatenessFor] = useState<JourneyGraderAttempt | null>(null);
  const [extendFor, setExtendFor] = useState<JourneyGraderAttempt | null>(null);
  const [pagedFor, setPagedFor] = useState(assignmentId);
  if (pagedFor !== assignmentId) { setPagedFor(assignmentId); setCursors([undefined]); }

  const cursor = cursors[cursors.length - 1];
  const { data, isLoading, error, refetch } = useJourneyAttempts(online && assignmentId ? assignmentId : '', cursor);
  const rows = data?.data ?? [];
  const nextCursor = data?.nextCursor ?? null;

  if (!online) return <JourneyOfflineNotice />;

  return (
    <>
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
            <GraderAttemptTable
              rows={rows}
              onMark={setEntryFor}
              onHistory={setHistoryFor}
              onLateness={setLatenessFor}
              onExtend={setExtendFor}
            />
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
      <LatenessFactsDrawer
        open={Boolean(latenessFor)}
        attemptId={latenessFor?.attemptId ?? null}
        learnerName={latenessFor ? learnerLabel(latenessFor) : undefined}
        onClose={() => setLatenessFor(null)}
      />
      {extendFor && (
        <ExtensionGrantDialog
          open
          assignmentId={assignmentId}
          studentRef={extendFor.learner.studentRef}
          learnerName={learnerLabel(extendFor)}
          timeZone={timeZone}
          onClose={() => setExtendFor(null)}
        />
      )}
    </>
  );
}
