/**
 * Parent Child Attendance Page
 * View attendance history and notes for parent's children
 */

import { useState, useEffect, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import PersonIcon from "@mui/icons-material/Person";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { studentPortalService, type AttendanceRecord, type AttendanceStatus } from "@/lib/api/student-portal";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWeekend } from "date-fns";
import Box from "@mui/material/Box";

const ChildAttendance = () => {
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  // Get parent's children
  const { data: childrenData, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");

  // Transform children data
  type StudentWithProfile = {
    id: string;
    admission_number?: string | null;
    profiles?: {
      id?: string;
      full_name?: string | null;
    } | null;
    enrollments?: Array<{
      id?: string;
      class_id?: string | null;
      classes?: {
        name?: string | null;
      } | null;
    }> | null;
  };

  const children = childrenData?.map((s: StudentWithProfile) => ({
    id: s.id,
    name: s.profiles?.full_name || "Unknown",
    admissionNumber: s.admission_number || "",
    class: s.enrollments?.[0]?.classes?.name || "Not assigned",
    profileId: s.profiles?.id || "",
  })) || [];

  // Auto-select first child if only one and nothing selected
  useEffect(() => {
    if (children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [children.length, selectedChildId]);

  // Get selected child's attendance for the month
  const { data: attendanceRecords, isLoading: attendanceLoading } = useQuery({
    queryKey: ["child-attendance", selectedChildId, selectedMonth, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id) return [];

      const monthStart = startOfMonth(selectedMonth);
      const monthEnd = endOfMonth(selectedMonth);

      return studentPortalService.getAttendanceRecords(
        selectedChildId,
        profile.tenant_id,
        format(monthStart, "yyyy-MM-dd"),
        format(monthEnd, "yyyy-MM-dd")
      );
    },
    enabled: !!selectedChildId && !!profile?.tenant_id,
  });

  const selectedChild = children.find(c => c.id === selectedChildId);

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

  const _getStatusColor = (status: AttendanceStatus) => {
    switch (status) {
      case "present":
        return "bg-green-500";
      case "absent":
        return "bg-red-500";
      case "late":
        return "bg-yellow-500";
      case "excused":
        return "bg-blue-500";
      case "holiday":
        return "bg-gray-400";
      default:
        return "bg-gray-200";
    }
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

  if (childrenLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  if (children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Attendance</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View attendance history and notes
          </Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Attendance</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          View attendance history and notes
        </Box>
      </div>

      {/* Child Selector (if multiple children) */}
      {children.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.name} ({child.class})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {!selectedChildId ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Please select a child to view their attendance.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Student Info and Month Selector */}
          <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' } ,  display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <Card sx={{ width: { md: 'auto' } }}>
              <CardContent sx={{ pt: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <PersonIcon sx={{ height: 32, width: 32, color: 'text.secondary' }} />
                  <div>
                    <Box component="p" sx={{ fontWeight: 600 }}>{selectedChild?.name}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {selectedChild?.class} • {selectedChild?.admissionNumber}
                    </Box>
                  </div>
                </Box>
              </CardContent>
            </Card>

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

          {/* Statistics Cards */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attendance Rate</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.rate}%</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.present}</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
                <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats.absent}</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late</CardTitle>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.late}</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Excused</CardTitle>
                <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{stats.excused}</Box>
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
              <CardDescription>Daily attendance status with notes</CardDescription>
            </CardHeader>
            <CardContent>
              {attendanceLoading ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1 }}>
                  {Array.from({ length: 35 }).map((_, i) => (
                    <Skeleton key={i} sx={{ height: 64, width: '100%' }} />
                  ))}
                </Box>
              ) : (
                <>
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
                </>
              )}
            </CardContent>
          </Card>

          {/* Detailed Attendance List */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Details</CardTitle>
              <CardDescription>Detailed records with check-in times and notes</CardDescription>
            </CardHeader>
            <CardContent>
              {attendanceLoading ? (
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
                      key={record.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        {getStatusIcon(record.status)}
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{format(new Date(record.date), "EEEE, MMMM d, yyyy")}</Box>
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
        </>
      )}
    </Box>
  );
};

export default ChildAttendance;
