/**
 * Parent Child Attendance Page
 * View attendance history and notes for parent's children
 */

import { useState, useEffect } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWeekend } from "date-fns";
import { cn } from "@/lib/utils";

type AttendanceStatus = "present" | "absent" | "late" | "excused" | "holiday";

interface AttendanceRecord {
  id: string;
  date: string;
  status: AttendanceStatus;
  check_in_time?: string;
  check_out_time?: string;
  notes?: string;
  recorded_by?: {
    full_name?: string;
  };
}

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

      const { data, error } = await supabase
        .from("attendance_records")
        .select(`
          id,
          date,
          status,
          check_in_time,
          check_out_time,
          notes,
          recorded_by:profiles!attendance_records_recorded_by_fkey(full_name)
        `)
        .eq("student_id", selectedChildId)
        .eq("tenant_id", profile.tenant_id)
        .gte("date", format(monthStart, "yyyy-MM-dd"))
        .lte("date", format(monthEnd, "yyyy-MM-dd"))
        .order("date", { ascending: true });

      if (error) throw error;
      return (data || []) as AttendanceRecord[];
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

  const getStatusColor = (status: AttendanceStatus) => {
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
        return <CheckCircleIcon className="h-4 w-4 text-green-600" />;
      case "absent":
        return <CancelIcon className="h-4 w-4 text-red-600" />;
      case "late":
        return <AccessTimeIcon className="h-4 w-4 text-yellow-600" />;
      case "excused":
        return <ErrorIcon className="h-4 w-4 text-blue-600" />;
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
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">My Child's Attendance</h1>
          <p className="text-muted-foreground">
            View attendance history and notes
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">My Child's Attendance</h1>
        <p className="text-muted-foreground">
          View attendance history and notes
        </p>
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
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Please select a child to view their attendance.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Student Info and Month Selector */}
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <Card className="w-full md:w-auto">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <PersonIcon className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <p className="font-semibold">{selectedChild?.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedChild?.class} • {selectedChild?.admissionNumber}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Select
              value={format(selectedMonth, "yyyy-MM")}
              onValueChange={(value) => setSelectedMonth(new Date(value + "-01"))}
            >
              <SelectTrigger className="w-[200px]">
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
          </div>

          {/* Statistics Cards */}
          <div className="grid gap-4 md:grid-cols-5">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.rate}%</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Present</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats.present}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Absent</CardTitle>
                <CancelIcon className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">{stats.absent}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Late</CardTitle>
                <AccessTimeIcon className="h-4 w-4 text-yellow-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">{stats.late}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Excused</CardTitle>
                <ErrorIcon className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{stats.excused}</div>
              </CardContent>
            </Card>
          </div>

          {/* Attendance Calendar */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Attendance Calendar - {format(selectedMonth, "MMMM yyyy")}
              </CardTitle>
              <CardDescription>Daily attendance status with notes</CardDescription>
            </CardHeader>
            <CardContent>
              {attendanceLoading ? (
                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: 35 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <>
                  {/* Day headers */}
                  <div className="grid grid-cols-7 gap-2 mb-2">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                      <div key={day} className="text-center text-sm font-medium text-muted-foreground py-2">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar grid */}
                  <div className="grid grid-cols-7 gap-2">
                    {/* Empty cells for days before the month starts */}
                    {Array.from({ length: calendarDays[0].getDay() }).map((_, i) => (
                      <div key={`empty-${i}`} className="h-16" />
                    ))}

                    {/* Calendar days */}
                    {calendarDays.map((date) => {
                      const attendance = getAttendanceForDate(date);
                      const isWeekendDay = isWeekend(date);
                      const isFuture = date > new Date();

                      return (
                        <div
                          key={date.toISOString()}
                          className={cn(
                            "h-16 p-1 border rounded-lg flex flex-col",
                            isWeekendDay && "bg-muted/50",
                            isFuture && "opacity-50"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">{format(date, "d")}</span>
                            {attendance && getStatusIcon(attendance.status)}
                          </div>
                          {attendance && (
                            <div className="mt-auto">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-xs w-full justify-center",
                                  attendance.status === "present" && "bg-green-100 text-green-800 border-green-300",
                                  attendance.status === "absent" && "bg-red-100 text-red-800 border-red-300",
                                  attendance.status === "late" && "bg-yellow-100 text-yellow-800 border-yellow-300",
                                  attendance.status === "excused" && "bg-blue-100 text-blue-800 border-blue-300"
                                )}
                              >
                                {attendance.status}
                              </Badge>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="flex items-center gap-4 mt-4 pt-4 border-t">
                    <span className="text-sm font-medium">Legend:</span>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-green-500" />
                      <span className="text-sm">Present</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-red-500" />
                      <span className="text-sm">Absent</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-yellow-500" />
                      <span className="text-sm">Late</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-blue-500" />
                      <span className="text-sm">Excused</span>
                    </div>
                  </div>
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
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !attendanceRecords || attendanceRecords.length === 0 ? (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    No attendance records found for this month.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-2">
                  {attendanceRecords.map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        {getStatusIcon(record.status)}
                        <div>
                          <p className="font-medium">{format(new Date(record.date), "EEEE, MMMM d, yyyy")}</p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            {record.check_in_time && (
                              <span>Check-in: {record.check_in_time}</span>
                            )}
                            {record.check_out_time && (
                              <span>• Check-out: {record.check_out_time}</span>
                            )}
                          </div>
                          {record.notes && (
                            <p className="text-sm text-muted-foreground mt-1 italic">
                              Note: {record.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      <Badge
                        variant={
                          record.status === "present" ? "default" :
                            record.status === "absent" ? "destructive" :
                              record.status === "late" ? "secondary" : "outline"
                        }
                      >
                        {record.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default ChildAttendance;
