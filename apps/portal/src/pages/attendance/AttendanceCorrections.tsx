/**
 * Feature 31 FR-044 (J044): the way in to correcting a committed register. The
 * server lists the sessions the person's grant and assignments cover; choosing
 * one opens its committed record, so no id is typed. Correcting is the same
 * append-only act as on the marking screen.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, List, ListItem, Typography } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { purgeProjection } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { listCommittedSessions } from '@/lib/api/attendance-configured-register';
import { CommittedRegister } from './configured/CommittedRegister';

const FAILED = 'Could not load. Try again.';
const TOUCH = { minHeight: 48 };

export default function AttendanceCorrections() {
  const projection = useCapabilityProjection();
  const content = () => {
    if (projection.status === 'loading') return <CircularProgress aria-label="Loading" />;
    if (projection.status === 'unavailable') {
      return <Failed onRetry={() => purgeProjection()} />;
    }
    return projection.admitted.has('BP-ATTENDANCE-CORRECT-001')
      ? <Sessions />
      : <Typography>This is not available in your school&apos;s release.</Typography>;
  };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Correct attendance"
        description="Choose a committed session, then correct a mark with a reason."
      />
      {content()}
    </Box>
  );
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert severity="error" action={<Button color="inherit" sx={TOUCH} onClick={onRetry}>Retry</Button>}>
      {FAILED}
    </Alert>
  );
}

function Sessions() {
  const { profile } = useAuth();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [chosen, setChosen] = useState<string | null>(null);
  const after = cursors[cursors.length - 1];
  const query = useQuery({
    // Keys carry the school and the person, so a cached list never crosses either.
    queryKey: ['attendance-committed-sessions', profile?.tenant_id, profile?.id, after ?? null],
    queryFn: () => listCommittedSessions(after),
    retry: false,
  });
  if (query.isError) return <Failed onRetry={() => void query.refetch()} />;
  if (!query.data) return <CircularProgress aria-label="Loading committed sessions" />;
  const { data, meta } = query.data;
  const page = (next: (string | undefined)[]) => {
    setChosen(null);
    setCursors(next);
  };
  return (
    <>
      {data.length === 0 && <Typography>No committed session is open to you.</Typography>}
      <List aria-label="Committed sessions" disablePadding>
        {data.map((session) => (
          <ListItem key={session.session_id} disableGutters divider sx={{ gap: 2, flexWrap: 'wrap' }}>
            <Typography sx={{ flexGrow: 1 }}>
              {`${session.session_date}, ${session.class_name ?? 'Class'}, ${session.configured_session_id}`}
            </Typography>
            <Button
              variant="outlined"
              sx={TOUCH}
              aria-pressed={chosen === session.session_id}
              aria-label={`Open register: ${session.session_date} ${session.class_name ?? 'Class'} ${session.configured_session_id}`}
              onClick={() => setChosen(session.session_id)}
            >
              Open register
            </Button>
          </ListItem>
        ))}
      </List>
      <Box component="nav" aria-label="Session pages" sx={{ display: 'flex', gap: 1 }}>
        {cursors.length > 1 && <Button sx={TOUCH} onClick={() => page(cursors.slice(0, -1))}>Newer sessions</Button>}
        {meta.hasMore && meta.nextCursor && (
          <Button sx={TOUCH} onClick={() => page([...cursors, meta.nextCursor ?? undefined])}>Older sessions</Button>
        )}
      </Box>
      {chosen && <CommittedRegister key={chosen} sessionId={chosen} />}
    </>
  );
}
