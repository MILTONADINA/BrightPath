/**
 * Attendance Tracker
 * Track and manage student attendance
 *
 * Feature 41 FR-005/FR-006: the page renders through ViewStateBoundary, so a
 * failed read is an error with re-read (or its registered side state, by
 * code) and never "No attendance records" or zero counts.
 */

import { useState } from "react";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAttendance } from "@/hooks/useAttendance";
import { formatDbDate } from "@/lib/db-calendar-date";

import { ViewStateBoundary, listQueryViewState } from "@/components/states/view-state";

import Box from "@mui/material/Box";
interface AttendanceRecord { id: string; date: string; classes?: { name: string }; attendance_entries?: { status: string }[]; }

export default function AttendanceTracker() {
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);
  const limit = 25;

  const { attendanceRecords, pagination, isPending, error, listComplete, refetch } = useAttendance({ classId: classId || undefined, date: date || undefined, page, limit });

  const typedRecords = (attendanceRecords || []) as AttendanceRecord[];
  const view = listQueryViewState({
    requested: true,
    pending: isPending,
    error,
    items: attendanceRecords,
    complete: listComplete,
  });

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
          <Input value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }} placeholder="Enter class ID..." />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Date (optional)</Label>
          <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} />
        </Box>
      </Box>

      <ViewStateBoundary
        view={view}
        label="Attendance records"
        onRetry={() => { void refetch(); }}
        empty={{
          title: "No attendance records for these filters",
          description: "No register has been saved for this class and date.",
        }}
      >

          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Entries on this page</CardTitle>
                <EventAvailableIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{total}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present on this page</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{present}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent on this page</CardTitle>
                <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{absent}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late on this page</CardTitle>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{late}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Attendance Records</CardTitle><CardDescription>Showing {typedRecords.length} of {pagination.total} sessions (page {pagination.page})</CardDescription></CardHeader>
            <CardContent>
              {typedRecords.length > 0 && (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Class</TableHead><TableHead sx={{ textAlign: 'center' }}>Present</TableHead><TableHead sx={{ textAlign: 'center' }}>Absent</TableHead><TableHead sx={{ textAlign: 'center' }}>Late</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRecords.map((rec) => {
                      const entries = rec.attendance_entries || [];
                      return (
                        <TableRow key={rec.id}>
                          <TableCell>{formatDbDate(rec.date, "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ fontWeight: 500 }}>{rec.classes?.name || "-"}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors.present}>{entries.filter(e => e.status === "present").length}</Badge></TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors.absent}>{entries.filter(e => e.status === "absent").length}</Badge></TableCell>
                          <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors.late}>{entries.filter(e => e.status === "late").length}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
              {pagination.total > pagination.limit && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1, mt: 2 }}>
                  <Button variant="outline" size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
                  <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Page {pagination.page}</Box>
                  <Button variant="outline" size="sm" aria-label="Next page" disabled={!pagination.hasMore} onClick={() => setPage((value) => value + 1)}>Next</Button>
                </Box>
              )}
            </CardContent>
          </Card>
      </ViewStateBoundary>
    </Box>
  );
}
