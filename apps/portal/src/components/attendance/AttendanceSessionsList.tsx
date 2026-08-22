import { useQuery } from "@tanstack/react-query";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";
import { fetchAttendanceSessions, type AttendanceSession } from "@/lib/api/attendance";

export function AttendanceSessionsList() {
  const navigate = useNavigate();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["attendance-sessions"],
    queryFn: () => fetchAttendanceSessions(20),
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 64, width: '100%' }} />
        ))}
      </Box>
    );
  }

  if (!sessions || sessions.length === 0) {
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
            <TableHead>Course</TableHead>
            <TableHead>Type</TableHead>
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
                <TableCell>{session.courses?.name || "General"}</TableCell>
                <TableCell>
                  <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                    {session.session_type || "Regular"}
                  </Badge>
                </TableCell>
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
                      onClick={() =>
                        navigate(`/attendance/session/${session.id}`)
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
                        // loads this session's existing records.
                        navigate(
                          `/attendance/mark/${cid}?date=${session.date}&type=${session.session_type ?? 'daily'}`,
                        );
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
    </Box>
  );
}
