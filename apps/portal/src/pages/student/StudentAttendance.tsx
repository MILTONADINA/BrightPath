/**
 * Student Attendance Page
 * View personal attendance history
 */

import { useState, useMemo } from "react";
import { attendanceRate } from "@/lib/attendance-rate";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BarChartIcon from "@mui/icons-material/BarChart";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService } from "@/lib/api/student-portal";
import { format, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import { AttendanceCalendar } from "./AttendanceCalendar";
import { AttendanceHalfDayStatCard } from "./AttendanceHalfDayStatCard";
import { attendanceBadgeVariant, attendanceStatusLabel, getStatusIcon } from "./AttendanceCalendar.helpers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

const StudentAttendance = () => {
  const { profile } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  // Get student ID
  const {
    data: studentData,
    isLoading: studentLoading,
    error: studentError,
    refetch: refetchStudent,
  } = useQuery({
    queryKey: ["student-for-attendance", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentProfile(profile.id);
    },
    enabled: !!profile?.id,
  });

  // Get attendance records for selected month
  const {
    data: attendanceRecords,
    isLoading: attendanceLoading,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: ["student-attendance", studentData?.id, selectedMonth, profile?.tenant_id],
    queryFn: async () => {
      if (!studentData?.id || !profile?.tenant_id) return [];

      const monthStart = startOfMonth(selectedMonth);
      const monthEnd = endOfMonth(selectedMonth);

      return studentPortalService.getAttendanceRecords(
        studentData.id,
        profile.tenant_id,
        format(monthStart, "yyyy-MM-dd"),
        format(monthEnd, "yyyy-MM-dd")
      );
    },
    enabled: !!studentData?.id && !!profile?.tenant_id,
  });

  // Calculate attendance statistics
  const stats = useMemo(() => {
    if (!attendanceRecords) return { present: 0, absent: 0, late: 0, excused: 0, halfDay: 0, rate: 0 };

    const present = attendanceRecords.filter(r => r.status === "present").length;
    const absent = attendanceRecords.filter(r => r.status === "absent").length;
    const late = attendanceRecords.filter(r => r.status === "late").length;
    const excused = attendanceRecords.filter(r => r.status === "excused").length;
    const halfDay = attendanceRecords.filter(r => r.status === "half_day").length;
    // Denominator is every status the backend can record (present, absent, late,
    // excused, half_day), so half_day lowers the rate as it does server-side.
    const total = present + absent + late + excused + halfDay;
    // `(present + late) / total` here disagreed with the backend's
    // `present / total`, so the same child's attendance read one percentage on
    // the parent dashboard and a higher one on this page.
    const rate = attendanceRate(present, total);

    return { present, absent, late, excused, halfDay, rate };
  }, [attendanceRecords]);

  // Generate calendar days for the month
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);
    return eachDayOfInterval({ start: monthStart, end: monthEnd });
  }, [selectedMonth]);

  // Generate month options for the selector
  const monthOptions = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(date);
    }
    return months;
  }, []);

  const isLoading = studentLoading || attendanceLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(6, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} sx={{ height: 128 }} />
          ))}
        </Box>
      </Box>
    );
  }

  // A failed request is NOT an empty attendance month and NOT a missing profile.
  // Without these branches `stats` fell back to its all-zero seed and the page
  // published a fabricated "Attendance Rate 0%" plus "No attendance records found
  // for this month" during an outage - indistinguishable from a real 0% term.
  // Mirrors the parent-facing twin, pages/parent/ChildAttendance.tsx.
  if (studentError) {
    return <ErrorState error={studentError} retry={() => { void refetchStudent(); /* void: TanStack refetch does not reject by default */ }} />;
  }

  if (attendanceError) {
    return <ErrorState error={attendanceError} retry={() => { void refetchAttendance(); /* void: TanStack refetch does not reject by default */ }} />;
  }

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Attendance"
          description="View your personal attendance history"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Attendance"
        description="View your personal attendance history"
      />

      {/* Month Selector */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Month:</Box>
            <Select
              value={format(selectedMonth, "yyyy-MM")}
              onValueChange={(value) => setSelectedMonth(new Date(value + "-01"))}
            >
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthOptions.map((date) => (
                  <SelectItem key={format(date, "yyyy-MM")} value={format(date, "yyyy-MM")}>
                    {format(date, "MMMM yyyy")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Statistics */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(6, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attendance Rate</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{stats.rate}%</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>{stats.present}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
            <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'red.600' }}>{stats.absent}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'yellow.600' }}>{stats.late}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Excused</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600' }}>{stats.excused}</Box>
          </CardContent>
        </Card>

        <AttendanceHalfDayStatCard count={stats.halfDay} fontSize="1.875rem" />
      </Box>

      {/* Attendance Calendar */}
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={attendanceRecords}
      />

      {/* Detailed Records */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BarChartIcon sx={{ height: 20, width: 20 }} />
            Detailed Records
          </CardTitle>
          <CardDescription>Day-by-day attendance status</CardDescription>
        </CardHeader>
        <CardContent>
          {attendanceRecords && attendanceRecords.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {attendanceRecords.map((record, idx) => (
                <Box
                  key={`${record.date}-${idx}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    {getStatusIcon(record.status)}
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {formatDbDate(record.date, "EEEE, MMMM d, yyyy")}
                    </Box>
                  </Box>
                  <Badge variant={attendanceBadgeVariant(record.status)}>
                    {attendanceStatusLabel(record.status)}
                  </Badge>
                </Box>
              ))}
            </Box>
          ) : (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No attendance records found for this month.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default StudentAttendance;
