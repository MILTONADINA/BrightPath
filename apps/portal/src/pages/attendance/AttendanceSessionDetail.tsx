import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { fetchAttendanceSessions, type AttendanceSession } from "@/lib/api/attendance";

/**
 * /attendance/session/:id — single attendance-session view (the directory
 * "View session" button). Previously a dead-end (audit F-010). Resolves the
 * session from the sessions list (already loaded on the parent page) so it
 * renders real present/absent counts.
 */
export default function AttendanceSessionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const sessionsQuery = useQuery({
    queryKey: ["attendance-sessions", "detail"],
    queryFn: () => fetchAttendanceSessions(100),
  });

  const session: AttendanceSession | undefined = sessionsQuery.data?.find((s) => s.id === id);
  const records = session?.attendance_records ?? [];
  const present = records.filter((r) => r.status === "present").length;
  const absent = records.filter((r) => r.status === "absent").length;
  const late = records.filter((r) => r.status === "late").length;
  const total = records.length;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowBackIcon sx={{ height: 16, width: 16 }} />
        </Button>
        <Box>
          <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
            {sessionsQuery.isLoading ? "Loading…" : session?.class_sections?.name || session?.courses?.name || "Attendance Session"}
          </Box>
          <Box component="p" sx={{ color: "text.secondary" }}>{session?.date || ""}</Box>
        </Box>
      </Box>

      {sessionsQuery.isError && (
        <Card>
          <CardContent sx={{ p: 4, textAlign: "center", color: "error.main" }}>
            Could not load this session. {(sessionsQuery.error as Error)?.message || "Please try again."}
            <Box sx={{ mt: 2 }}>
              <Button variant="outline" onClick={() => sessionsQuery.refetch()}>Retry</Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {sessionsQuery.isLoading && <Skeleton sx={{ height: 140, width: "100%" }} />}

      {!sessionsQuery.isLoading && !sessionsQuery.isError && !session && (
        <Card>
          <CardContent sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
            This session was not found among the recent sessions.
          </CardContent>
        </Card>
      )}

      {session && (
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
            <CardDescription>
              Taken by {session.profiles?.full_name || "—"}
              {session.session_type ? ` · ${session.session_type}` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "repeat(2, 1fr)", md: "repeat(4, 1fr)" } }}>
              <Box>
                <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Total</Box>
                <Box sx={{ fontWeight: 700, fontSize: "1.5rem" }}>{total}</Box>
              </Box>
              <Box>
                <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Present</Box>
                <Box sx={{ fontWeight: 700, fontSize: "1.5rem", color: "success.main" }}>{present}</Box>
              </Box>
              <Box>
                <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Absent</Box>
                <Box sx={{ fontWeight: 700, fontSize: "1.5rem", color: "error.main" }}>{absent}</Box>
              </Box>
              <Box>
                <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Late</Box>
                <Box sx={{ fontWeight: 700, fontSize: "1.5rem", color: "warning.main" }}>{late}</Box>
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
    </Box>
  );
}
