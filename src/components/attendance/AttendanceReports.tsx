import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttendanceSummary } from "@/types/attendance";
import type {
  ClassSectionBasic,
  AttendanceRecordWithRelations,
} from "@/types/database";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";

export function AttendanceReports() {
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [reportType, setReportType] = useState<string>("summary");

  const { data: classes } = useQuery({
    queryKey: ["class-sections-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_sections")
        .select("id, name")
        .order("name");

      if (error) throw error;
      return data as ClassSectionBasic[] | null;
    },
  });

  const { data: reportData, isLoading } = useQuery({
    queryKey: ["attendance-report", selectedClass, reportType],
    queryFn: async () => {
      let query = supabase.from("attendance_records").select(`
          id,
          status,
          student_id,
          students!inner(
            admission_number,
            profiles!inner(
              full_name
            )
          ),
          attendance_sessions!inner(
            date,
            class_section_id
          )
        `);

      if (selectedClass !== "all") {
        query = query.eq("attendance_sessions.class_section_id", selectedClass);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Group by student for summary
      const studentStats = new Map<string, AttendanceSummary>();
      (data as unknown as AttendanceRecordWithRelations[] | null)?.forEach(
        (record) => {
          const studentId = record.student_id;
          if (!studentStats.has(studentId)) {
            studentStats.set(studentId, {
              student_id: studentId,
              name: record.students?.profiles?.full_name || "Unknown",
              admission_number: record.students?.admission_number || "N/A",
              present: 0,
              absent: 0,
              late: 0,
              total: 0,
            });
          }
          const stats = studentStats.get(studentId);
          if (stats) {
            stats.total++;
            if (record.status === ATTENDANCE_STATUS_VALUES.PRESENT)
              stats.present++;
            if (record.status === ATTENDANCE_STATUS_VALUES.ABSENT)
              stats.absent++;
            if (record.status === ATTENDANCE_STATUS_VALUES.LATE) stats.late++;
          }
        }
      );

      return Array.from(studentStats.values()).map((stats) => ({
        ...stats,
        attendanceRate: Math.round((stats.present / stats.total) * 100),
      }));
    },
  });

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Reports</CardTitle>
        <CardDescription>
          View detailed attendance statistics and trends
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-5 sm:mb-6">
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="w-full sm:w-64 text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation">
              <SelectValue placeholder="Select class" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes?.map((cls) => (
                <SelectItem key={cls.id} value={String(cls.id)}>
                  {cls.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={reportType} onValueChange={setReportType}>
            <SelectTrigger className="w-full sm:w-48 text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="summary">Summary</SelectItem>
              <SelectItem value="detailed">Detailed</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            className="w-full sm:w-auto sm:ml-auto text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation"
          >
            <Download className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
            Export
          </Button>
        </div>

        {!reportData || reportData.length === 0 ? (
          <div className="text-center py-12 border rounded-lg">
            <p className="text-muted-foreground">No attendance data found</p>
          </div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admission No.</TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead>Present</TableHead>
                  <TableHead>Absent</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Total Sessions</TableHead>
                  <TableHead className="text-right">Attendance Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportData.map((student) => (
                  <TableRow key={student.student_id}>
                    <TableCell className="font-medium">
                      {String(student.admission_number)}
                    </TableCell>
                    <TableCell>{String(student.name)}</TableCell>
                    <TableCell>{Number(student.present)}</TableCell>
                    <TableCell>{Number(student.absent)}</TableCell>
                    <TableCell>{Number(student.late)}</TableCell>
                    <TableCell>{Number(student.total)}</TableCell>
                    <TableCell className="text-right font-medium">
                      {Number(student.attendanceRate)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
