import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ux';
import { AttendanceCountTiles } from './attendance-status-ux';
import { fetchAttendanceSession, type AttendanceSession } from '@/lib/api/attendance';

/**
 * /attendance/session/:id — single attendance-session view (the directory
 * "View session" button). Previously a dead-end (audit F-010). Resolves the
 * session directly by id so an older authorized session cannot disappear just
 * because it is outside the recent-session directory page.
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
  const present = records.filter((r) => r.status === 'present').length;
  const absent = records.filter((r) => r.status === 'absent').length;
  const late = records.filter((r) => r.status === 'late').length;
  const total = records.length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button variant="ghost" size="icon" onClick={() => { void navigate(-1); }} aria-label="Back" sx={{ minHeight: '48px', minWidth: '48px' }}>
          <ArrowBackIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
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

      {sessionQuery.isError && (
        <Card>
          <CardContent role="alert" sx={{ p: 4, textAlign: 'center' }}>
            <StatusChip tone="error" label="Could not load this session" size="small" />{' '}
            {(sessionQuery.error as Error)?.message || 'Please try again.'}
            <Box sx={{ mt: 2 }}>
              <Button variant="outline" onClick={() => { void sessionQuery.refetch(); }} sx={{ minHeight: '48px', minWidth: '48px' }}>
                Retry
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {sessionQuery.isLoading && <Skeleton sx={{ height: 140, width: '100%' }} />}

      {!sessionQuery.isLoading && !sessionQuery.isError && !session && (
        <Card>
          <CardContent sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
            This attendance session is unavailable.
          </CardContent>
        </Card>
      )}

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
            <AttendanceCountTiles
              label="Session totals"
              tiles={[
                { key: 'total', label: 'Total', value: total },
                { key: 'present', label: 'Present', value: present, status: 'present' },
                { key: 'absent', label: 'Absent', value: absent, status: 'absent' },
                { key: 'late', label: 'Late', value: late, status: 'late' },
              ]}
            />
            {total > 0 && (
              <Box sx={{ mt: 2 }}>
                <StatusChip tone="info" label={`${Math.round((present / total) * 100)}% attendance`} size="small" />
              </Box>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
