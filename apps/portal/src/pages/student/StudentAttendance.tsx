/**
 * Student Attendance Page
 * View personal attendance history
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService, type AttendanceRecord, type AttendanceStatus } from "@/lib/api/student-portal";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWeekend } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";

const StudentAttendance = () => {
  const { profile } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  // Get student ID
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-for-attendance", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentProfile(profile.id);
    },
    enabled: !!profile?.id,
  });

  // Get attendance records for selected month
  const { data: attendanceRecords, isLoading: attendanceLoading } = useQuery({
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
    if (!attendanceRecords) return { present: 0, absent: 0, late: 0, excused: 0, rate: 0 };

    const present = attendanceRecords.filter(r => r.status === "present").length;
    const absent = attendanceRecords.filter(r => r.status === "absent").length;
    const late = attendanceRecords.filter(r => r.status === "late").length;
    const excused = attendanceRecords.filter(r => r.status === "excused").length;
    const total = present + absent + late + excused;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

    return { present, absent, late, excused, rate };
  }, [attendanceRecords]);

  // Generate calendar days for the month
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);
    return eachDayOfInterval({ start: monthStart, end: monthEnd });
  }, [selectedMonth]);

  // Get attendance status for a specific date
  const getAttendanceForDate = (date: Date): AttendanceRecord | undefined => {
    return attendanceRecords?.find(r => isSameDay(new Date(r.date), date));
  };

  const getStatusIcon = (status: AttendanceStatus) => {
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
  };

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
        <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} sx={{ height: 128 }} />
          ))}
        </Box>
      </Box>
    );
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
      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
      </Box>

      {/* Attendance Calendar */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
            Attendance Calendar - {format(selectedMonth, "MMMM yyyy")}
          </CardTitle>
          <CardDescription>Daily attendance record</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Day headers */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1, mb: 1 }}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <Box key={day} sx={{ textAlign: 'center', fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', py: 1 }}>
                {day}
              </Box>
            ))}
          </Box>

          {/* Calendar grid */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1 }}>
            {/* Empty cells for days before the month starts */}
            {Array.from({ length: calendarDays[0].getDay() }).map((_, i) => (
              <Box key={`empty-${i}`} sx={{ height: '64px' }}/>
            ))}

            {/* Calendar days */}
            {calendarDays.map((date) => {
              const attendance = getAttendanceForDate(date);
              const _isWeekendDay = isWeekend(date);
              const _isFuture = date > new Date();

              return (
                <div
                  key={date.toISOString()}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{format(date, "d")}</Box>
                    {attendance && getStatusIcon(attendance.status)}
                  </Box>
                  {attendance && (
                    <Box sx={{ mt: 'auto' }}>
                      <Badge
                        variant="outline"
                      >
                        {attendance.status}
                      </Badge>
                    </Box>
                  )}
                </div>
              );
            })}
          </Box>

          {/* Legend */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Legend:</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'green.500' }}/>
              <Box component="span" sx={{ fontSize: '0.875rem' }}>Present</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'red.500' }}/>
              <Box component="span" sx={{ fontSize: '0.875rem' }}>Absent</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'yellow.500' }}/>
              <Box component="span" sx={{ fontSize: '0.875rem' }}>Late</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'blue.500' }}/>
              <Box component="span" sx={{ fontSize: '0.875rem' }}>Excused</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Detailed Records */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BarChartIcon sx={{ height: 20, width: 20 }} />
            Detailed Records
          </CardTitle>
          <CardDescription>Check-in times and notes</CardDescription>
        </CardHeader>
        <CardContent>
          {attendanceRecords && attendanceRecords.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {attendanceRecords.map((record) => (
                <Box
                  key={record.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    {getStatusIcon(record.status)}
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>
                        {format(new Date(record.date), "EEEE, MMMM d, yyyy")}
                      </Box>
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
