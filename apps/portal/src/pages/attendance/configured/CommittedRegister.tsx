import { useEffect, useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { decodeHttpFailure } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { getCommittedRegister, type CommittedRegisterView } from '@/lib/api/attendance-configured-register';
import { readAttendanceRefusal } from '@/lib/api/attendance-configured';
import { AttendanceCommittedMarks } from '../correction/AttendanceCommittedMarks';
import { ATTENDANCE_MARK_CORRECTION_OPERATION_ID } from '../correction/attendanceCorrectionPayload';
import { CommittedRecordSection, CommittedRecordSummary } from './CommittedRecordSection';

const NOT_AVAILABLE = 'The committed record is not available to you.';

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

/** Read server versions even after reopening; never infer version 1 from local marks. */
export function CommittedRegister({ sessionId }: { sessionId: string }) {
  // The release catalogue binds this read to the correction requirement only.
  const admitted = useIsOperationAdmitted(ATTENDANCE_MARK_CORRECTION_OPERATION_ID);
  return (
    <CommittedRecordSection>
      {admitted
        ? <RegisterPages key={sessionId} sessionId={sessionId} />
        : <Typography variant="body2">{NOT_AVAILABLE}</Typography>}
    </CommittedRecordSection>
  );
}

function RegisterPages({ sessionId }: { sessionId: string }) {
  const [after, setAfter] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<CommittedRegisterView | null>(null);
  const [error, setError] = useState<ReadFailure | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    getCommittedRegister(sessionId, { after, limit: 50, include_history: true })
      .then((page) => {
        if (!live) return;
        if (page.marks.meta.hasMore && !page.marks.meta.nextCursor) {
          throw new Error('The committed register has no continuation cursor');
        }
        setView(page);
      })
      .catch((failure: unknown) => {
        if (live) setError(readFailure(failure));
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [sessionId, after, attempt]);
  if (loading) return <CircularProgress aria-label="Loading committed record" />;
  if (error?.code === 'ATTENDANCE_COMMIT_NOT_FOUND') {
    return <Typography variant="body2">No committed record exists for this session.</Typography>;
  }
  if (error?.code === 'ATTENDANCE_SESSION_NOT_FOUND') {
    return <Typography variant="body2">{NOT_AVAILABLE}</Typography>;
  }
  if (error) {
    return <>
      <Alert severity="error">
        Could not load. Try again. {error.message}
        {error.reference && ` Reference: ${error.reference}`}
      </Alert>
      <Button sx={{ minHeight: 48 }} onClick={() => setAttempt((count) => count + 1)}>Read the committed record again</Button>
    </>;
  }
  if (!view) return null;
  const rows = view.marks.data.map((mark) => ({
    commit_id: view.commit_id, learner_id: mark.learner_id,
    version_no: mark.version_no, status: mark.current_status,
  }));
  return <>
    <CommittedRecordSummary record={view} />
    <Stack spacing={2} sx={{ alignSelf: 'stretch' }}>
      <AttendanceCommittedMarks key={`${view.commit_id}:${after ?? ''}`} rows={rows} headingLevel="h4" />
      {view.marks.data.map((mark) => <Typography key={mark.learner_id} variant="body2">
        Mark history: {mark.versions?.map((v) => `${v.status}, version ${v.version_no}`).join(' → ')}
      </Typography>)}
      {view.marks.meta.hasMore && <Button sx={{ minHeight: 48 }} onClick={() => setAfter(view.marks.meta.nextCursor ?? undefined)}>
        Next committed marks
      </Button>}
      {after && <Button sx={{ minHeight: 48 }} onClick={() => setAfter(undefined)}>First committed marks</Button>}
    </Stack>
  </>;
}
