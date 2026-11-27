/**
 * Parent Child Attendance Page
 * View attendance history and notes for parent's children
 */

import { useState, useEffect, useMemo } from "react";
import { attendanceRate } from "@/lib/attendance-rate";
import ErrorIcon from "@mui/icons-material/Error";
import PersonIcon from "@mui/icons-material/Person";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { studentPortalService } from "@/lib/api/student-portal";
import { format, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import Box from "@mui/material/Box";
import { ChildAttendanceStatsCards } from "./ChildAttendanceStatsCards";
import { ChildAttendanceCalendar } from "./ChildAttendanceCalendar";
import { ChildAttendanceDetailList } from "./ChildAttendanceDetailList";

const ChildAttendance = () => {
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  // Get parent's children
  const {
    data: childrenData,
    isLoading: childrenLoading,
    error: childrenError,
    refetch: refetchChildren,
  } = useChildrenForParent(profile?.id || "");

  // Transform children data
  type StudentWithProfile = {
    id: string;
    admission_number?: string | null;
    profiles?: { id?: string; full_name?: string | null } | null;
    enrollments?: Array<{ id?: string; class_id?: string | null; classes?: { name?: string | null } | null }> | null;
  };

  const children = childrenData?.map((s: StudentWithProfile) => ({
    id: s.id,
    name: s.profiles?.full_name || "Unknown",
    admissionNumber: s.admission_number || "",
    class: s.enrollments?.[0]?.classes?.name || "Not assigned",
    profileId: s.profiles?.id || "",
  })) || [];

  // Auto-select first child
  useEffect(() => {
    if (children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [children.length, selectedChildId]);

  // Get selected child's attendance for the month
  const {
    data: attendanceRecords,
    isLoading: attendanceLoading,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: ["child-attendance", selectedChildId, selectedMonth, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id) return [];
      const monthStart = startOfMonth(selectedMonth);
      const monthEnd = endOfMonth(selectedMonth);
      return studentPortalService.getAttendanceRecords(
        selectedChildId, profile.tenant_id,
        format(monthStart, "yyyy-MM-dd"), format(monthEnd, "yyyy-MM-dd")
      );
    },
    enabled: !!selectedChildId && !!profile?.tenant_id,
  });

  const selectedChild = children.find(c => c.id === selectedChildId);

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
      months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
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

  if (childrenError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Attendance</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>View attendance history and notes</Box>
        </div>
        <ErrorState error={childrenError} retry={() => void refetchChildren()} />
      </Box>
    );
  }

  if (children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Attendance</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>View attendance history and notes</Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>No children found. Please contact the school administrator to link your child's account.</AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Attendance</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>View attendance history and notes</Box>
      </div>

      {/* Child Selector (if multiple children) */}
      {children.length > 1 && (
        <Card>
          <CardHeader><CardTitle>Select Child</CardTitle></CardHeader>
          <CardContent>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger><SelectValue placeholder="Choose a child" /></SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>{child.name} ({child.class})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {!selectedChildId ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>Please select a child to view their attendance.</AlertDescription>
        </Alert>
      ) : attendanceError ? (
        <ErrorState error={attendanceError} retry={() => void refetchAttendance()} />
      ) : (
        <>
          {/* Student Info and Month Selector */}
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'space-between' }}>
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
              <SelectTrigger sx={{ width: '200px' }}><SelectValue /></SelectTrigger>
              <SelectContent>
                {monthOptions.map((date) => (
                  <SelectItem key={format(date, "yyyy-MM")} value={format(date, "yyyy-MM")}>
                    {format(date, "MMMM yyyy")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <ChildAttendanceStatsCards stats={stats} />

          <ChildAttendanceCalendar
            selectedMonth={selectedMonth}
            calendarDays={calendarDays}
            attendanceRecords={attendanceRecords}
            isLoading={attendanceLoading}
          />

          <ChildAttendanceDetailList
            attendanceRecords={attendanceRecords}
            isLoading={attendanceLoading}
          />
        </>
      )}
    </Box>
  );
};

export default ChildAttendance;
