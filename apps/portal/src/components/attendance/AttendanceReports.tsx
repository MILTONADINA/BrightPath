import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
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
import type { ClassSectionBasic } from "@/types/database";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { downloadText } from "@/lib/utils/download";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { ErrorState } from "@/components/shared/ErrorState";
import { fetchAttendanceReportRows } from "./attendance-report-data";

/**
 * RFC-4180 CSV cell: neutralize formula-injection first, then quote/escape any
 * value containing a comma, double-quote, or newline (doubling embedded quotes).
 */
function toCsvCell(value: string | number): string {
  const safe = neutralizeSpreadsheetValue(String(value));
  if (typeof safe === "string" && /[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return String(safe);
}

export function AttendanceReports() {
  const { locale } = useTenantConfig();
  const [selectedClass, setSelectedClass] = useState<string>("all");

  const { data: classes, error: classesError, refetch: refetchClasses } = useQuery({
    queryKey: ["class-sections-list"],
    queryFn: async () => {
      const response = await backendApi.get('/exams/completeness/class-sections');
      return response.data as ClassSectionBasic[] | null;
    },
  });

  const { data: reportData, isLoading, error: reportError, refetch: refetchReport } = useQuery({
    queryKey: ["attendance-report", selectedClass],
    queryFn: () => fetchAttendanceReportRows(selectedClass),
  });

  const handleExport = () => {
    if (!reportData || reportData.length === 0) return;
    const header = [
      "Admission No.",
      "Student Name",
      "Present",
      "Absent",
      "Late",
      "Total Sessions",
      "Attendance Rate (%)",
    ];
    const rows = reportData.map((s) => [
      s.admission_number,
      s.name,
      s.present,
      s.absent,
      s.late,
      s.total,
      s.attendanceRate,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(toCsvCell).join(","))
      .join("\n");
    downloadText(
      csv,
      `attendance-report-${tenantToday(locale.timezone)}.csv`,
      "text/csv",
    );
  };

  if (isLoading) {
    return <Skeleton sx={{ height: 384, width: '100%' }} />;
  }

  const readError = classesError ?? reportError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Attendance report unavailable"
        retry={() => void Promise.all([refetchClasses(), refetchReport()])}
      />
    );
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

          {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={!reportData || reportData.length === 0}
              sx={{ width: { sm: 'auto' }, ml: { sm: 'auto' }, fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
            >
              <DownloadIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
              Export
            </Button>
          )}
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
