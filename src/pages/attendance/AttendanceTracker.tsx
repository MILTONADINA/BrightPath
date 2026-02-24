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
    <div className="space-y-6">
      <PageHeader title="Attendance Tracker" description="Track and manage student attendance" />

      <div className="grid gap-4 md:grid-cols-2 max-w-2xl">
        <div className="space-y-2">
          <Label>Class ID (optional)</Label>
          <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
        </div>
        <div className="space-y-2">
          <Label>Date (optional)</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {error && (
        <ErrorState
          error={error}
          title="Failed to load attendance"
          message="Please try again or contact support."
        />
      )}

      {isLoading && <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>}

      {!isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Entries</CardTitle>
                <EventAvailableIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{total}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Present</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{present}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Absent</CardTitle>
                <CancelIcon className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-red-600">{absent}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Late</CardTitle>
                <AccessTimeIcon className="h-4 w-4 text-yellow-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-yellow-600">{late}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Attendance Records</CardTitle><CardDescription>{typedRecords.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedRecords.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Class</TableHead><TableHead className="text-center">Present</TableHead><TableHead className="text-center">Absent</TableHead><TableHead className="text-center">Late</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRecords.slice(0, 30).map((rec) => {
                      const entries = rec.attendance_entries || [];
                      return (
                        <TableRow key={rec.id}>
                          <TableCell>{format(new Date(rec.date), "MMM d, yyyy")}</TableCell>
                          <TableCell className="font-medium">{rec.classes?.name || "-"}</TableCell>
                          <TableCell className="text-center"><Badge className={statusColors.present}>{entries.filter(e => e.status === "present").length}</Badge></TableCell>
                          <TableCell className="text-center"><Badge className={statusColors.absent}>{entries.filter(e => e.status === "absent").length}</Badge></TableCell>
                          <TableCell className="text-center"><Badge className={statusColors.late}>{entries.filter(e => e.status === "late").length}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><EventAvailableIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No attendance records</p></div>)}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
