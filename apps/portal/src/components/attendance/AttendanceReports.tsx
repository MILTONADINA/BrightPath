import { useState } from "react";
import Box from "@mui/material/Box";
import DownloadIcon from "@mui/icons-material/Download";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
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
      const response = await backendApi.get('/exams/completeness/class-sections');
      return response.data as ClassSectionBasic[] | null;
    },
  });

  const { data: reportData, isLoading } = useQuery({
    queryKey: ["attendance-report", selectedClass, reportType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedClass !== "all") {
        params.append('class_id', selectedClass);
      }
      const response = await backendApi.get(`/attendance/records?${params.toString()}`);
      const body = response.data;
      // GET /attendance/records paginates: the service returns { data, meta }.
      // The axios interceptor unwraps only the outer envelope, so the inner
      // array lives at body.data — a bare `?.forEach` would NOT short-circuit
      // (the object is truthy) and throw. Mirror lib/api/attendance.ts.
      const records = (Array.isArray(body)
        ? body
        : ((body as { data?: AttendanceRecordWithRelations[] })?.data ??
          [])) as AttendanceRecordWithRelations[];

      // Group by student for summary
      const studentStats = new Map<string, AttendanceSummary>();
      records.forEach(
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
    return <Skeleton sx={{ height: 384, width: '100%' }} />;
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
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 2 }, mb: { xs: 2.5, sm: 3 } }}>
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger sx={{ width: { sm: 256 }, fontSize: { sm: '0.875rem' }, minHeight: '48px' }}>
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
            <SelectTrigger sx={{ width: { sm: 192 }, fontSize: { sm: '0.875rem' }, minHeight: '48px' }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="summary">Summary</SelectItem>
              <SelectItem value="detailed">Detailed</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            sx={{ width: { sm: 'auto' }, ml: { sm: 'auto' }, fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
          >
            <DownloadIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
            Export
          </Button>
        </Box>

        {!reportData || reportData.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'divider', borderRadius: 2 }}>
            <Box component="p" sx={{ color: 'text.secondary' }}>No attendance data found</Box>
          </Box>
        ) : (
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admission No.</TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead>Present</TableHead>
                  <TableHead>Absent</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Total Sessions</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Attendance Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportData.map((student) => (
                  <TableRow key={student.student_id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {String(student.admission_number)}
                    </TableCell>
                    <TableCell>{String(student.name)}</TableCell>
                    <TableCell>{Number(student.present)}</TableCell>
                    <TableCell>{Number(student.absent)}</TableCell>
                    <TableCell>{Number(student.late)}</TableCell>
                    <TableCell>{Number(student.total)}</TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                      {Number(student.attendanceRate)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
