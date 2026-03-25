/**
 * Attendance Tracker
 * Track and manage student attendance
 */

import { useState } from "react";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAttendance } from "@/hooks/useAttendance";
import { format } from "date-fns";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
interface AttendanceRecord { id: string; date: string; classes?: { name: string }; attendance_entries?: { status: string }[]; }

export default function AttendanceTracker() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState("");

  const { attendanceRecords, isLoading, error } = useAttendance({ classId: classId || undefined, date: date || undefined });

  const typedRecords = (attendanceRecords || []) as AttendanceRecord[];

  const countByStatus = (records: AttendanceRecord[], status: string) => {
    return records.reduce((acc, r) => acc + (r.attendance_entries?.filter(e => e.status === status).length || 0), 0);
  };

  const present = countByStatus(typedRecords, "present");
  const absent = countByStatus(typedRecords, "absent");
  const late = countByStatus(typedRecords, "late");
  const total = present + absent + late + countByStatus(typedRecords, "excused");

  const statusColors: Record<string, string> = { present: "bg-green-100 text-green-800", absent: "bg-red-100 text-red-800", late: "bg-yellow-100 text-yellow-800", excused: "bg-blue-100 text-blue-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Attendance Tracker" description="Track and manage student attendance" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2, maxWidth: '42rem' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Class ID (optional)</Label>
          <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Date (optional)</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Box>
      </Box>

      {error && (
        <ErrorState
          error={error}
          title="Failed to load attendance"
          message="Please try again or contact support."
        />
      )}

      {isLoading && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>}

      {!isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Entries</CardTitle>
                <EventAvailableIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{total}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{present}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
                <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{absent}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late</CardTitle>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{late}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Attendance Records</CardTitle><CardDescription>{typedRecords.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedRecords.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Class</TableHead><TableHead sx={{ textAlign: 'center' }}>Present</TableHead><TableHead sx={{ textAlign: 'center' }}>Absent</TableHead><TableHead sx={{ textAlign: 'center' }}>Late</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRecords.slice(0, 30).map((rec) => {
                      const entries = rec.attendance_entries || [];
                      return (
                        <TableRow key={rec.id}>
                          <TableCell>{format(new Date(rec.date), "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ fontWeight: 500 }}>{rec.classes?.name || "-"}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors.present}>{entries.filter(e => e.status === "present").length}</Badge></TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors.absent}>{entries.filter(e => e.status === "absent").length}</Badge></TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors.late}>{entries.filter(e => e.status === "late").length}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventAvailableIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No attendance records</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
