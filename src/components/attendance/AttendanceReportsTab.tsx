import { useState } from "react";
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
import { useClassAttendanceStats, useStudentAttendanceStats } from "@/hooks/use-attendance-stats";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { Progress } from "@/components/ui/progress";
import type { ClassSectionWithProgram } from "@/types/database";

export function AttendanceReportsTab() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const { data: classSections } = useClassSections();
  const { data: classStats } = useClassAttendanceStats(selectedClass);
  const { data: enrollments } = useClassEnrollments(selectedClass);

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl sm:text-xl md:text-lg lg:text-base">Generate Report</CardTitle>
          <CardDescription className="text-base sm:text-sm md:text-xs">
            Select filters to view attendance reports
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-5 md:gap-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="start-date">Start Date</Label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date for attendance report"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="end-date">End Date</Label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End date for attendance report"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>

          <Button variant="outline" className="w-full sm:w-auto h-12 sm:h-11 md:h-10 lg:h-9 touch-manipulation text-lg sm:text-base md:text-sm">
            <DownloadIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4 md:h-3 md:w-3" />
            Export to Excel
          </Button>
        </CardContent>
      </Card>

      {/* Class Statistics */}
      {selectedClass && classStats && (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl sm:text-xl md:text-lg lg:text-base">Class Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-5 md:gap-4">
              <div>
                <p className="text-base sm:text-sm md:text-xs text-muted-foreground">Total Sessions</p>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{classStats.totalSessions}</p>
              </div>
              <div>
                <p className="text-base sm:text-sm md:text-xs text-muted-foreground">Present</p>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold text-success">{classStats.present}</p>
              </div>
              <div>
                <p className="text-base sm:text-sm md:text-xs text-muted-foreground">Absent</p>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold text-destructive">{classStats.absent}</p>
              </div>
              <div>
                <p className="text-base sm:text-sm md:text-xs text-muted-foreground">Attendance Rate</p>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{classStats.attendanceRate.toFixed(1)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Student-wise Report */}
      {selectedClass && enrollments && enrollments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl sm:text-xl md:text-lg lg:text-base">Student Attendance Report</CardTitle>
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
          <CardContent className="py-16 sm:py-14 md:py-12 lg:py-10 text-center">
            <DescriptionIcon className="h-16 w-16 sm:h-14 sm:w-14 md:h-12 md:w-12 lg:h-10 lg:w-10 text-muted-foreground mx-auto mb-6 sm:mb-5 md:mb-4" />
            <p className="text-base sm:text-sm md:text-xs text-muted-foreground">
              Select a class to view attendance reports
            </p>
          </CardContent>
        </Card>
      )}
    </div>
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

  const getStatusColor = (rate: number) => {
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
      <TableCell className="font-medium">{studentName}</TableCell>
      <TableCell>{admissionNumber}</TableCell>
      <TableCell className="text-success">{stats.present}</TableCell>
      <TableCell className="text-destructive">{stats.absent}</TableCell>
      <TableCell className="text-warning">{stats.late}</TableCell>
      <TableCell>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Progress value={stats.attendanceRate} className="w-20" />
            <span className="text-sm font-medium">{stats.attendanceRate.toFixed(1)}%</span>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <span className={`text-sm font-medium ${getStatusColor(stats.attendanceRate)}`}>
          {getStatusLabel(stats.attendanceRate)}
        </span>
      </TableCell>
    </TableRow>
  );
}
