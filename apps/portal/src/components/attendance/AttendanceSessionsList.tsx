import { useInfiniteQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";
import { fetchAttendanceSessions, type AttendanceSession } from "@/lib/api/attendance";
import { ErrorState } from "@/components/shared/ErrorState";

export function AttendanceSessionsList() {
  const navigate = useNavigate();

  const {
    data,
    isLoading,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["attendance-sessions"],
    queryFn: ({ pageParam }) => fetchAttendanceSessions(20, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
  });
  const sessions: AttendanceSession[] =
    data?.pages.flatMap((page) => page.data) ?? [];

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 64, width: '100%' }} />
        ))}
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Attendance sessions unavailable"
        retry={() => void refetch()}
      />
    );
  }

  if (sessions.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'divider', borderRadius: 2 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>No attendance sessions found</Box>
      </Box>
    );
  }

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Class</TableHead>
            <TableHead>Taken By</TableHead>
            <TableHead>Records</TableHead>
            <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((session: AttendanceSession) => {
            const present =
              session.attendance_records?.filter(
                (r) => r.status === ATTENDANCE_STATUS_VALUES.PRESENT
              ).length || 0;
            const total = session.attendance_records?.length || 0;

            return (
              <TableRow key={session.id}>
                <TableCell sx={{ fontWeight: 500 }}>
                  {formatDbDate(session.date, "MMM dd, yyyy")}
                </TableCell>
                <TableCell>{session.class_sections?.name || "—"}</TableCell>
                <TableCell>{session.profiles?.full_name || "—"}</TableCell>
                <TableCell>
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>
                    {present}/{total} present
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="View session"
                      onClick={() => { void navigate(`/attendance/session/${session.id}`); /* navigate result is handled by the router */ }
                      }
                    >
                      <VisibilityIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Edit session"
                      disabled={!session.class_sections?.id}
                      onClick={() => {
                        const cid = session.class_sections?.id;
                        if (!cid) return;
                        // /attendance/mark/:classId expects the CLASS-SECTION id
                        // (not the session id). Pass date+type so MarkAttendance
                        // loads this session's existing records for that date.
                        void navigate(
                          `/attendance/mark/${cid}?date=${session.date}`,
                        ); // navigate result is handled by the router
                      }}
                    >
                      <EditIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {hasNextPage && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 1.5 }}>
          <Button
            size="sm"
            variant="ghost"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </Box>
      )}
    </Box>
  );
}
