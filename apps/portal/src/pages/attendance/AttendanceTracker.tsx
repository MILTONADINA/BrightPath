/**
 * Attendance Tracker
 * Track and manage student attendance
 */

import { useState } from "react";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAttendance } from "@/hooks/useAttendance";
import { formatDbDate } from "@/lib/db-calendar-date";

import { ErrorState } from "@/components/shared/ErrorState";
import { AttendanceCountTiles } from "./attendance-status-ux";

import Box from "@mui/material/Box";
interface AttendanceRecord { id: string; date: string; classes?: { name: string }; attendance_entries?: { status: string }[]; }

export default function AttendanceTracker() {
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);
  const limit = 25;

  const { attendanceRecords, pagination, isLoading, error } = useAttendance({ classId: classId || undefined, date: date || undefined, page, limit });

  const typedRecords = (attendanceRecords || []) as AttendanceRecord[];

  const countByStatus = (records: AttendanceRecord[], status: string) => {
    return records.reduce((acc, r) => acc + (r.attendance_entries?.filter(e => e.status === status).length || 0), 0);
  };

  const present = countByStatus(typedRecords, "present");
  const absent = countByStatus(typedRecords, "absent");
  const late = countByStatus(typedRecords, "late");
  const total = present + absent + late + countByStatus(typedRecords, "excused");

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Attendance Tracker" description="Track and manage student attendance" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2, maxWidth: '42rem' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Class ID (optional)</Label>
          <Input aria-label="Class ID (optional)" value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }} placeholder="Enter class ID..." />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Date (optional)</Label>
          <Input aria-label="Date (optional)" type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} />
        </Box>
      </Box>

      {error && (
        <ErrorState
          error={error}
          title="Failed to load attendance"
          message="Please try again or contact support."
        />
      )}

      {isLoading && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} aria-label="Loading attendance" /></Box>}

      {!isLoading && (
        <>
          <AttendanceCountTiles
            label="Attendance on this page"
            tiles={[
              { key: "total", label: "Entries on this page", value: total },
              { key: "present", label: "Present on this page", value: present, status: "present" },
              { key: "absent", label: "Absent on this page", value: absent, status: "absent" },
              { key: "late", label: "Late on this page", value: late, status: "late" },
            ]}
          />

          <Card>
            <CardHeader><CardTitle>Attendance Records</CardTitle><CardDescription>Showing {typedRecords.length} of {pagination.total} sessions (page {pagination.page})</CardDescription></CardHeader>
            <CardContent>
              {typedRecords.length > 0 ? (
                <Box role="region" tabIndex={0} aria-label="Attendance records (scrolls sideways)" sx={{ overflowX: 'auto', maxWidth: '100%' }}>
                <Table>
                  <TableHeader><TableRow><TableHead sx={{ position: 'sticky', left: 0, zIndex: 2, bgcolor: 'background.paper' }}>Date</TableHead><TableHead>Class</TableHead><TableHead sx={{ textAlign: 'center' }}>Present</TableHead><TableHead sx={{ textAlign: 'center' }}>Absent</TableHead><TableHead sx={{ textAlign: 'center' }}>Late</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRecords.map((rec) => {
                      const entries = rec.attendance_entries || [];
                      return (
                        <TableRow key={rec.id}>
                          <TableCell component="th" scope="row" sx={{ position: 'sticky', left: 0, zIndex: 1, bgcolor: 'background.paper' }}>{formatDbDate(rec.date, "MMM d, yyyy")}</TableCell>
                          <TableCell sx={{ fontWeight: 500 }}>{rec.classes?.name || "-"}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>{entries.filter(e => e.status === "present").length}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>{entries.filter(e => e.status === "absent").length}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>{entries.filter(e => e.status === "late").length}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                </Box>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventAvailableIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No attendance records</p></Box>)}
              {pagination.total > pagination.limit && (
                <Box component="nav" aria-label="Attendance record pages" sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 1, mt: 2 }}>
                  <Button variant="outline" sx={{ minHeight: '48px', minWidth: '48px' }} aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
                  <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Page {pagination.page}</Box>
                  <Button variant="outline" sx={{ minHeight: '48px', minWidth: '48px' }} aria-label="Next page" disabled={!pagination.hasMore} onClick={() => setPage((value) => value + 1)}>Next</Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
