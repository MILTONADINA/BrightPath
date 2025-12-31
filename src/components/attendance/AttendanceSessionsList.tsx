import { useQuery } from "@tanstack/react-query";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { supabase } from "@/integrations/supabase/client";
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
import { format } from "date-fns";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";

interface AttendanceSession {
  id: string;
  date: string;
  session_type: string | null;
  created_at: string;
  class_sections: { id: string; name: string } | null;
  courses: { id: string; name: string } | null;
  profiles: { full_name: string | null } | null;
  attendance_records: { status: string }[];
}

export function AttendanceSessionsList() {
  const navigate = useNavigate();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["attendance-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select(
          `
          id,
          date,
          session_type,
          created_at,
          class_sections(
            id,
            name
          ),
          courses(
            id,
            name
          ),
          profiles!attendance_sessions_taken_by_fkey(
            full_name
          ),
          attendance_records(
            status
          )
        `
        )
        .order("date", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data as unknown as AttendanceSession[];
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!sessions || sessions.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg">
        <p className="text-muted-foreground">No attendance sessions found</p>
      </div>
    );
  }

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Class</TableHead>
            <TableHead>Course</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Taken By</TableHead>
            <TableHead>Records</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((session) => {
            const present =
              session.attendance_records?.filter(
                (r) => r.status === ATTENDANCE_STATUS_VALUES.PRESENT
              ).length || 0;
            const total = session.attendance_records?.length || 0;

            return (
              <TableRow key={session.id}>
                <TableCell className="font-medium">
                  {format(new Date(session.date), "MMM dd, yyyy")}
                </TableCell>
                <TableCell>{session.class_sections?.name || "—"}</TableCell>
                <TableCell>{session.courses?.name || "General"}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="capitalize">
                    {session.session_type || "Regular"}
                  </Badge>
                </TableCell>
                <TableCell>{session.profiles?.full_name || "—"}</TableCell>
                <TableCell>
                  <span className="text-sm">
                    {present}/{total} present
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        navigate(`/attendance/session/${session.id}`)
                      }
                    >
                      <VisibilityIcon className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(`/attendance/mark/${session.id}`)}
                    >
                      <EditIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
