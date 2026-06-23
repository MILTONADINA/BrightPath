import { useState } from "react";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClassSections } from "@/hooks/useAcademicData";
import { useClassAttendanceStats, useStudentAttendanceStats } from "@/hooks/useAttendanceStats";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { Progress } from "@/components/ui/progress";
import { exportToExcel } from "@/lib/excel-utils";
import type { ClassSectionWithProgram } from "@/types/database";

export function AttendanceReportsTab() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const { data: classSections } = useClassSections();
  const { data: classStats } = useClassAttendanceStats(selectedClass);
  const { data: enrollments } = useClassEnrollments(selectedClass);

  const handleExport = async () => {
    if (!selectedClass || !classStats) {
      toast.error("Select a class with attendance data before exporting");
      return;
    }

    const className =
      classSections?.find((s: ClassSectionWithProgram) => s.id === selectedClass)
        ?.name || selectedClass;

    const rows = [
      {
        Class: className,
        "Start Date": startDate || "All",
        "End Date": endDate || "All",
        "Total Records": classStats.total,
        Present: classStats.present,
        Absent: classStats.absent,
        Late: classStats.late,
        Excused: classStats.excused,
        "Attendance Rate (%)": Number(classStats.attendanceRate.toFixed(1)),
        Students: enrollments?.length ?? 0,
      },
    ];

    setIsExporting(true);
    try {
      await exportToExcel(
        rows,
        `attendance-report-${className}`.replace(/\s+/g, "-"),
        "Attendance",
      );
      toast.success("Attendance report exported");
    } catch {
      toast.error("Failed to export attendance report");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2.5, md: 2 } }}>
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { lg: '1rem' } }}>Generate Report</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.75rem' } }}>
            Select filters to view attendance reports
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: { xs: 3, sm: 2.5, md: 2 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class-report">Class *</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="class-report">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classSections?.map((section: ClassSectionWithProgram) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="start-date">Start Date</Label>
              <Box
                component="input"
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date for attendance report"
                sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', pl: 1.5, pr: 1.5, pt: 1, pb: 1, fontSize: '0.875rem' }}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="end-date">End Date</Label>
              <Box
                component="input"
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End date for attendance report"
                sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', pl: 1.5, pr: 1.5, pt: 1, pb: 1, fontSize: '0.875rem' }}
              />
            </Box>
          </Box>

          <Button
            variant="outline"
            onClick={handleExport}
            disabled={!selectedClass || !classStats || isExporting}
            sx={{ width: { sm: 'auto' }, height: { lg: 36 }, fontSize: { md: '0.875rem' } }}
          >
            <DownloadIcon sx={{ mr: 1, height: { md: 12 }, width: { md: 12 } }} />
            {isExporting ? "Exporting..." : "Export to Excel"}
          </Button>
        </CardContent>
      </Card>

      {/* Class Statistics */}
      {selectedClass && classStats && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { lg: '1rem' } }}>Class Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: { xs: 3, sm: 2.5, md: 2 } }}>
              <Box>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' }, color: 'text.secondary' }}>Total Sessions</Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700 }}>{classStats.totalSessions}</Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' }, color: 'text.secondary' }}>Present</Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700, color: 'success.main' }}>{classStats.present}</Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' }, color: 'text.secondary' }}>Absent</Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700, color: 'error.main' }}>{classStats.absent}</Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' }, color: 'text.secondary' }}>Attendance Rate</Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700 }}>{classStats.attendanceRate.toFixed(1)}%</Box>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Student-wise Report */}
      {selectedClass && enrollments && enrollments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { lg: '1rem' } }}>Student Attendance Report</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Admission No.</TableHead>
                  <TableHead>Present</TableHead>
                  <TableHead>Absent</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrollments.map((enrollment, index) => (
                  <StudentAttendanceRow
                    key={enrollment.student_id}
                    index={index + 1}
                    studentId={enrollment.student_id}
                    studentName={enrollment.students?.profiles?.full_name || "N/A"}
                    admissionNumber={enrollment.students?.admission_number || "N/A"}
                  />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {!selectedClass && (
        <Card>
          <CardContent sx={{ py: { lg: 5 }, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: { lg: 40 }, width: { lg: 40 }, color: 'text.secondary', mx: 'auto', mb: { md: 2 } }} />
            <Box component="p" sx={{ fontSize: { md: '0.75rem' }, color: 'text.secondary' }}>
              Select a class to view attendance reports
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

// Helper component for student row
function StudentAttendanceRow({
  index,
  studentId,
  studentName,
  admissionNumber,
}: {
  index: number;
  studentId: string;
  studentName: string;
  admissionNumber: string;
}) {
  const { data: stats } = useStudentAttendanceStats(studentId);

  if (!stats) {
    return (
      <TableRow>
        <TableCell>{index}</TableCell>
        <TableCell>{studentName}</TableCell>
        <TableCell>{admissionNumber}</TableCell>
        <TableCell colSpan={5}>Loading...</TableCell>
      </TableRow>
    );
  }

  const _getStatusColor = (rate: number) => {
    if (rate >= 90) return "text-success";
    if (rate >= 75) return "text-warning";
    return "text-destructive";
  };

  const getStatusLabel = (rate: number) => {
    if (rate >= 90) return "Excellent";
    if (rate >= 75) return "Good";
    if (rate >= 60) return "Fair";
    return "Poor";
  };

  return (
    <TableRow>
      <TableCell>{index}</TableCell>
      <TableCell sx={{ fontWeight: 500 }}>{studentName}</TableCell>
      <TableCell>{admissionNumber}</TableCell>
      <TableCell sx={{ color: 'success.main' }}>{stats.present}</TableCell>
      <TableCell sx={{ color: 'error.main' }}>{stats.absent}</TableCell>
      <TableCell sx={{ color: 'warning.main' }}>{stats.late}</TableCell>
      <TableCell>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Progress value={stats.attendanceRate} sx={{ width: 80 }} />
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stats.attendanceRate.toFixed(1)}%</Box>
          </Box>
        </Box>
      </TableCell>
      <TableCell>
        <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, color: stats.attendanceRate >= 90 ? 'success.main' : stats.attendanceRate >= 75 ? 'warning.main' : 'error.main' }}>
          {getStatusLabel(stats.attendanceRate)}
        </Box>
      </TableCell>
    </TableRow>
  );
}
