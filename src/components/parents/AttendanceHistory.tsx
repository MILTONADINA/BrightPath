import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Calendar, Clock, TrendingUp, AlertCircle, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

interface AttendanceHistoryProps {
  studentId: string;
}

interface AttendanceEntry {
  id: string;
  status: string;
  created_at: string;
  notes: string | null;
  attendance_records: {
    date: string;
    marked_by: string;
    classes: {
      name: string;
    };
  };
}

export function AttendanceHistory({ studentId }: AttendanceHistoryProps) {
  // Fetch real attendance data from Supabase
  const { data: attendanceData, isLoading, error } = useQuery({
    queryKey: ["student-attendance-history", studentId],
    queryFn: async () => {
      if (!studentId) return { entries: [], stats: null };

      // Fetch attendance entries for this student
      const { data: entries, error: entriesError } = await supabase
        .from("attendance_entries")
        .select(`
          id,
          status,
          created_at,
          notes,
          attendance_records (
            date,
            marked_by,
            classes (
              name
            )
          )
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (entriesError) {
        console.error("Error fetching attendance:", entriesError);
        throw entriesError;
      }

      // Calculate statistics
      const { data: statsData, error: statsError } = await supabase
        .from("attendance_entries")
        .select("status")
        .eq("student_id", studentId);

      if (statsError) {
        console.error("Error fetching attendance stats:", statsError);
      }

      const stats = {
        totalDays: statsData?.length || 0,
        present: statsData?.filter((e) => e.status === "present").length || 0,
        absent: statsData?.filter((e) => e.status === "absent").length || 0,
        late: statsData?.filter((e) => e.status === "late").length || 0,
        percentage: 0,
      };

      if (stats.totalDays > 0) {
        stats.percentage = Math.round((stats.present / stats.totalDays) * 100 * 10) / 10;
      }

      return { entries: entries || [], stats };
    },
    enabled: !!studentId,
  });

  const entries = attendanceData?.entries || [];
  const attendanceStats = attendanceData?.stats || {
    totalDays: 0,
    present: 0,
    absent: 0,
    late: 0,
    percentage: 0,
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "present":
        return "default";
      case "absent":
        return "destructive";
      case "late":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "present":
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "absent":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "late":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-8 w-8 mb-2" />
          <p>Unable to load attendance history</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {studentId && (
        <>
          {/* Attendance Summary */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-success" />
                  <p className="text-sm text-muted-foreground">Present</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-success">{attendanceStats.present}</p>
                <p className="text-xs text-muted-foreground">Days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <p className="text-sm text-muted-foreground">Absent</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-destructive">{attendanceStats.absent}</p>
                <p className="text-xs text-muted-foreground">Days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-warning" />
                  <p className="text-sm text-muted-foreground">Late</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-warning">{attendanceStats.late}</p>
                <p className="text-xs text-muted-foreground">Days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  <p className="text-sm text-muted-foreground">Attendance</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-primary">{attendanceStats.percentage}%</p>
                <p className="text-xs text-muted-foreground">Rate</p>
              </CardContent>
            </Card>
          </div>

          {/* Attendance Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span>Overall Attendance</span>
                  <span>{attendanceStats.percentage}%</span>
                </div>
                <Progress value={attendanceStats.percentage} className="h-3" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{attendanceStats.present} present out of {attendanceStats.totalDays} days</span>
                  <span>Target: 90%</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Attendance */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              {entries.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No attendance records found
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map((entry: AttendanceEntry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-medium">
                          {entry.attendance_records?.date
                            ? format(new Date(entry.attendance_records.date), "yyyy-MM-dd")
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {entry.attendance_records?.classes?.name || "-"}
                        </TableCell>
                        <TableCell>
                          {entry.notes || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(entry.status)}
                            <Badge variant={getStatusColor(entry.status)}>
                              {entry.status}
                            </Badge>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

