import { useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { decodeHttpFailure } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { purgeProjection } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { getCommittedRegister, type CommittedRegisterView } from '@/lib/api/attendance-configured-register';
import { readAttendanceRefusal } from '@/lib/api/attendance-configured';
import { AttendanceCommittedMarks } from '../correction/AttendanceCommittedMarks';
import { CommittedRecordSection, CommittedRecordSummary } from './CommittedRecordSection';
import { learnerLabelFor } from './learner-label';

const NOT_AVAILABLE = 'The committed record is not available to you.';
const NO_ROSTER: readonly string[] = [];

interface ReadFailure {
  code: string | null;
  message: string;
  reference: string | null;
}

function readFailure(failure: unknown): ReadFailure {
  const refusal = readAttendanceRefusal(failure);
  return {
    code: refusal?.code ?? null,
    message: refusal?.message ??
      (failure instanceof Error ? failure.message : 'The committed record could not be read'),
    reference: isAxiosError(failure) ? decodeHttpFailure(failure).correlationId : null,
  };
}

interface CommittedRegisterProps {
  sessionId: string;
  /** The session roster in its order, so a committed mark is named as its roster row is. */
  learners?: readonly string[];
}

/** Read server versions even after reopening; never infer version 1 from local marks. */
export function CommittedRegister({ sessionId, learners = NO_ROSTER }: CommittedRegisterProps) {
  const projection = useCapabilityProjection();
  const content = () => {
    // Unknown is not a refusal: show the loading or the failed read, never "not available".
    if (projection.status === 'loading') return <CircularProgress aria-label="Loading committed record" />;
    if (projection.status === 'unavailable') {
      return <>
        <Alert severity="error">Could not load. Try again.</Alert>
        <Button sx={{ minHeight: 48 }} onClick={() => purgeProjection()}>Retry</Button>
      </>;
    }
    // AttendanceCommitReadController_committed accepts either; correcting stays with the first.
    // Each id is written out so the portal capability-id census can read it.
    return projection.admitted.has('BP-ATTENDANCE-CORRECT-001') || projection.admitted.has('BP-ATTENDANCE-PROJECTION-001')
      ? <RegisterPages key={sessionId} sessionId={sessionId} learners={learners} />
      : <Typography variant="body2">{NOT_AVAILABLE}</Typography>;
  };
  return <CommittedRecordSection>{content()}</CommittedRecordSection>;
}

function ReadFailed({ error, onAgain }: { error: ReadFailure; onAgain: () => void }) {
  return <>
    <Alert severity="error">
      Could not load. Try again. {error.message}
      {error.reference && ` Reference: ${error.reference}`}
    </Alert>
    <Button sx={{ minHeight: 48 }} onClick={onAgain}>Read the committed record again</Button>
  </>;
}

function RegisterPages({ sessionId, learners }: Required<CommittedRegisterProps>) {
  const [after, setAfter] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [reread, setReread] = useState(0);
  const [view, setView] = useState<CommittedRegisterView | null>(null);
  const [error, setError] = useState<ReadFailure | null>(null);
  const [rereadError, setRereadError] = useState<ReadFailure | null>(null);
  const [loading, setLoading] = useState(true);
  const shownPage = useRef<string | null>(null);
  useEffect(() => {
    let live = true;
    // The page already on view is read again behind it, so its rows and any open dialog stay.
    const page = `${after ?? ''}:${attempt}`;
    const behind = shownPage.current === page;
    if (!behind) {
      setLoading(true);
      setError(null);
      setRereadError(null);
    }
    getCommittedRegister(sessionId, { after, limit: 50, include_history: true })
      .then((result) => {
        if (!live) return;
        if (result.marks.meta.hasMore && !result.marks.meta.nextCursor) {
          throw new Error('The committed register has no continuation cursor');
        }
        shownPage.current = page;
        setView(result);
        setRereadError(null);
      })
      .catch((failure: unknown) => {
        if (live) (behind ? setRereadError : setError)(readFailure(failure));
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [sessionId, after, attempt, reread]);
  const readAgain = () => setReread((count) => count + 1);
  if (loading) return <CircularProgress aria-label="Loading committed record" />;
  if (error?.code === 'ATTENDANCE_COMMIT_NOT_FOUND') {
    return <Typography variant="body2">No committed record exists for this session.</Typography>;
  }
  if (error?.code === 'ATTENDANCE_SESSION_NOT_FOUND') {
    return <Typography variant="body2">{NOT_AVAILABLE}</Typography>;
  }
  if (error) return <ReadFailed error={error} onAgain={() => setAttempt((count) => count + 1)} />;
  if (!view) return null;
  const rows = view.marks.data.map((mark) => ({
    commit_id: view.commit_id, learner_id: mark.learner_id,
    version_no: mark.version_no, status: mark.current_status,
  }));
  const labels = new Map<unknown, string>(
    rows.map((row) => [row, learnerLabelFor(row.learner_id, learners.indexOf(row.learner_id))]),
  );
  const history = (learnerId: string) => {
    const versions = view.marks.data.find((mark) => mark.learner_id === learnerId)?.versions;
    return versions && <Typography variant="body2">
      Mark history: {versions.map((v) => `${v.status}, version ${v.version_no}`).join(' → ')}
    </Typography>;
  };
  return <>
    <CommittedRecordSummary record={view} />
    {rereadError && <ReadFailed error={rereadError} onAgain={readAgain} />}
    <Stack spacing={2} sx={{ alignSelf: 'stretch' }}>
      <AttendanceCommittedMarks
        key={`${view.commit_id}:${after ?? ''}`}
        rows={rows}
        headingLevel="h4"
        learnerLabelOf={(row) => labels.get(row)}
        detailOf={history}
        onCorrected={readAgain}
      />
      {view.marks.meta.hasMore && <Button sx={{ minHeight: 48 }} onClick={() => setAfter(view.marks.meta.nextCursor ?? undefined)}>
        Next committed marks
      </Button>}
      {after && <Button sx={{ minHeight: 48 }} onClick={() => setAfter(undefined)}>First committed marks</Button>}
    </Stack>
  </>;
}
