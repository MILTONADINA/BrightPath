import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { fetchAttendanceSession, type AttendanceSession } from '@/lib/api/attendance';
import { ViewStateBoundary, listQueryViewState } from '@/components/states/view-state';
import { AttendanceCommittedMarks } from './correction/AttendanceCommittedMarks';

/**
 * /attendance/session/:id — single attendance-session view (the directory
 * "View session" button). Previously a dead-end (audit F-010). Resolves the
 * session directly by id so an older authorized session cannot disappear just
 * because it is outside the recent-session directory page.
 *
 * Feature 41 FR-005/FR-006: the register renders through ViewStateBoundary.
 * A failed read is an error with re-read (or its registered side state, by
 * code), never "unavailable" or an empty register; a read whose entries array
 * is missing is not proof of an empty register and renders as error.
 * FR-008: committed marks that carry correction facts are listed read-only
 * with "Correct with reason"; nothing here edits or undoes a committed mark.
 */
export default function AttendanceSessionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const sessionQuery = useQuery({
    queryKey: ['attendance-session', id],
    queryFn: () => {
      if (!id) throw new Error('Attendance session id is required');
      return fetchAttendanceSession(id);
    },
    enabled: Boolean(id),
  });

  const session: AttendanceSession | undefined = sessionQuery.data;
  const records = session?.attendance_records ?? [];
  const view = listQueryViewState({
    requested: Boolean(id),
    pending: sessionQuery.isPending,
    error: sessionQuery.error,
    items: session?.attendance_records,
    // One aggregate read returns all of its entries; a missing array is no proof.
    complete: session ? Array.isArray(session.attendance_records) : null,
  });
  const present = records.filter((r) => r.status === 'present').length;
  const absent = records.filter((r) => r.status === 'absent').length;
  const late = records.filter((r) => r.status === 'late').length;
  const total = records.length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button variant="ghost" size="icon" onClick={() => { void navigate(-1); }} aria-label="Back">
          <ArrowBackIcon sx={{ height: 16, width: 16 }} />
        </Button>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
            {sessionQuery.isLoading
              ? 'Loading…'
              : session?.class_sections?.name || session?.courses?.name || 'Attendance Session'}
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {session?.date || ''}
          </Box>
        </Box>
      </Box>

      <ViewStateBoundary
        view={view}
        label="Attendance register"
        onRetry={() => { void sessionQuery.refetch(); }}
        empty={{
          title: 'No marks recorded for this session',
          description: 'This register has no learner marks yet.',
        }}
      >
      {session && (
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
            <CardDescription>
              Taken by {session.profiles?.full_name || '—'}
              {session.session_type ? ` · ${session.session_type}` : ''}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
              }}
            >
              <Box>
                <Box
                  sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase' }}
                >
                  Total
                </Box>
                <Box sx={{ fontWeight: 700, fontSize: '1.5rem' }}>{total}</Box>
              </Box>
              <Box>
                <Box
                  sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase' }}
                >
                  Present
                </Box>
                <Box sx={{ fontWeight: 700, fontSize: '1.5rem', color: 'success.main' }}>
                  {present}
                </Box>
              </Box>
              <Box>
                <Box
                  sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase' }}
                >
                  Absent
                </Box>
                <Box sx={{ fontWeight: 700, fontSize: '1.5rem', color: 'error.main' }}>
                  {absent}
                </Box>
              </Box>
              <Box>
                <Box
                  sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase' }}
                >
                  Late
                </Box>
                <Box sx={{ fontWeight: 700, fontSize: '1.5rem', color: 'warning.main' }}>
                  {late}
                </Box>
              </Box>
            </Box>
            {total > 0 && (
              <Box sx={{ mt: 2 }}>
                <Badge variant="outline">{Math.round((present / total) * 100)}% attendance</Badge>
              </Box>
            )}
          </CardContent>
        </Card>
      )}
      {session && <AttendanceCommittedMarks rows={records} />}
      </ViewStateBoundary>
    </Box>
  );
}
