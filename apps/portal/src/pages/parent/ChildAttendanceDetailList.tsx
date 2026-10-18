/**
 * Child Attendance - Detail List
 * Extracted from ChildAttendance.tsx for file size compliance
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/api/student-portal";
import { formatDbDate } from "@/lib/db-calendar-date";
import Box from "@mui/material/Box";

function getStatusIcon(status: AttendanceStatus) {
  switch (status) {
    case "present":
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    case "absent":
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    case "late":
      return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    case "excused":
      return <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
    default:
      return null;
  }
}

interface ChildAttendanceDetailListProps {
  attendanceRecords: AttendanceRecord[] | undefined;
  isLoading: boolean;
}

export function ChildAttendanceDetailList({
  attendanceRecords,
  isLoading,
}: ChildAttendanceDetailListProps) {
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
                key={record.id}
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
                <Badge
                  variant={
                    record.status === "present" ? "default" :
                      record.status === "absent" ? "destructive" :
                        record.status === "late" ? "secondary" : "outline"
                  }
                >
                  {record.status}
                </Badge>
              </Box>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
