/**
 * Child Attendance - Detail List
 * Extracted from ChildAttendance.tsx for file size compliance
 */

import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { AttendanceRecord } from "@/lib/api/student-portal";
import { formatDbDate } from "@/lib/db-calendar-date";
import Box from "@mui/material/Box";
import { attendanceBadgeVariant, attendanceStatusLabel, getStatusIcon } from "@/pages/student/AttendanceCalendar.helpers";

interface ChildAttendanceDetailListProps {
  attendanceRecords: AttendanceRecord[] | undefined;
  isLoading: boolean;
}

export function ChildAttendanceDetailList({
  attendanceRecords,
  isLoading,
}: ChildAttendanceDetailListProps) {
  // Rows carry only { date, status }, and a day can hold several entries, so
  // key on date + status + the occurrence ordinal of that pair (stable when
  // other rows are added or removed) rather than the array position.
  const rowKeys = new Map<AttendanceRecord, string>();
  const seen = new Map<string, number>();
  for (const record of attendanceRecords ?? []) {
    const base = `${record.date}-${record.status}`;
    const ordinal = seen.get(base) ?? 0;
    seen.set(base, ordinal + 1);
    rowKeys.set(record, `${base}-${ordinal}`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Details</CardTitle>
        <CardDescription>Detailed records with check-in times and notes</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Skeleton sx={{ height: 48, width: '100%' }} />
            <Skeleton sx={{ height: 48, width: '100%' }} />
            <Skeleton sx={{ height: 48, width: '100%' }} />
          </Box>
        ) : !attendanceRecords || attendanceRecords.length === 0 ? (
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              No attendance records found for this month.
            </AlertDescription>
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {attendanceRecords.map((record) => (
              <Box
                key={rowKeys.get(record)}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  {getStatusIcon(record.status)}
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{formatDbDate(record.date, "EEEE, MMMM d, yyyy")}</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                      {record.check_in_time && (
                        <span>Check-in: {record.check_in_time}</span>
                      )}
                      {record.check_out_time && (
                        <span>• Check-out: {record.check_out_time}</span>
                      )}
                    </Box>
                    {record.notes && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, fontStyle: 'italic' }}>
                        Note: {record.notes}
                      </Box>
                    )}
                  </div>
                </Box>
                <Badge variant={attendanceBadgeVariant(record.status)}>
                  {attendanceStatusLabel(record.status)}
                </Badge>
              </Box>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
