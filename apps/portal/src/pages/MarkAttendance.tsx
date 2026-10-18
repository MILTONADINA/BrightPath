import { useState, useEffect, useMemo } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloudIcon from "@mui/icons-material/Cloud";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import SaveIcon from "@mui/icons-material/Save";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAttendance } from "@/hooks/useAttendance";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { ConflictResolutionDialog } from "@/components/attendance/ConflictResolutionDialog";
import { useAttendanceConflicts } from "@/hooks/useAttendanceConflicts";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import Box from "@mui/material/Box";
import { AttendanceTable, AttendanceStatsCards } from "./MarkAttendanceTable";
import { formatDbDate } from "@/lib/db-calendar-date";
import { useStableTenantDay } from "@/hooks/useStableTenantDay";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { toast } from "sonner";
import { MarkAttendanceReadFailure } from "./MarkAttendanceLoadState";
import { type AttendanceDraft, type AttendanceDraftStatus, hydrateAttendanceDraft, isAttendanceDraftComplete } from "./attendance-marking-guard";

const MarkAttendance = () => {
  const { classId } = useParams<{ classId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { locale, isLoading: tenantConfigLoading } = useTenantConfig();
  const explicitDate = searchParams.get("date");

  const configReady = !tenantConfigLoading;
  const date = useStableTenantDay(locale.timezone, explicitDate, configReady) ?? "";

  const {
    data: enrollments,
    isLoading: enrollmentsLoading,
    error: enrollmentsError,
    refetch: refetchEnrollments,
  } = useClassEnrollments(classId || "");
  const {
    attendanceRecords: existingSessions,
    createAttendanceSession,
    bulkUpsertAttendance,
    isMarking: isCreating,
    isUpserting: _isUpserting,
    isLoading: attendanceLoading,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useAttendance(
    { classId: classId || undefined, date: date || undefined },
    { enabled: Boolean(classId && date) },
  );

  const [attendance, setAttendance] = useState<AttendanceDraft>({});
  const studentIds = useMemo(
    () => enrollments?.map((enrollment) => enrollment.student_id) ?? [],
    [enrollments],
  );

  // Wire the SHARED offline queue (same hook useGradeEntry uses) so offline /
  // network-error attendance is actually persisted to IndexedDB and synced when
  // back online. A no-op stub here silently DISCARDED every offline save while
  // still showing a green "saved offline" toast (R4-01).
  const { isOnline, queueOperation, pendingCount } = useOfflineSync();
  const existingSession = existingSessions?.find(
    (record) => record.class_id === classId && record.date.slice(0, 10) === date,
  );

  const {
    conflictDialogOpen,
    setConflictDialogOpen,
    conflictData,
    handleSave,
    handleConflictResolution,
  } = useAttendanceConflicts({
    classId,
    date,
    sessionId: existingSession?.id,
    attendance,
    studentIds,
    setAttendance,
    existingSessions,
    createAttendanceSession,
    bulkUpsertAttendance,
    isOnline,
    queueOperation: (op) => {
      // useOfflineSync.queueOperation is async (persists to IndexedDB); the
      // conflict hook fires it fire-and-forget, so swallow the promise here
      // while still surfacing failures to the production logger.
      void Promise.resolve(queueOperation(op)).catch(async (err) => {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to queue offline attendance op:", err);
      });
    },
    pendingCount,
  });

  useEffect(() => {
    if (!enrollments || !classId || attendanceError) return;
    setAttendance(
      hydrateAttendanceDraft(
        studentIds,
        existingSession?.attendance_entries ?? [],
      ),
    );
  }, [enrollments, existingSession, classId, attendanceError, studentIds]);

  if (!classId) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
          <Alert>
            <AlertDescription>Class ID is missing. Please navigate from a valid class.</AlertDescription>
          </Alert>
        </Box>
      </DashboardLayout>
    );
  }

  const handleStatusChange = (studentId: string, status: AttendanceDraftStatus) => {
    setAttendance({ ...attendance, [studentId]: { ...attendance[studentId], status } });
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setAttendance({ ...attendance, [studentId]: { ...attendance[studentId], remarks } });
  };

  const handleMarkAll = (status: string) => {
    if (enrollments && enrollments.length > 20) {
      const confirmed = window.confirm(
        `Are you sure you want to mark all ${enrollments.length} students as ${status}?`
      );
      if (!confirmed) return;
    }
    const newAttendance = { ...attendance };
    Object.keys(newAttendance).forEach((studentId) => {
      if (newAttendance[studentId]) newAttendance[studentId].status = status;
    });
    setAttendance(newAttendance);
  };

  if ((tenantConfigLoading && !explicitDate) || enrollmentsLoading || attendanceLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite', height: '32px', width: '33%', bgcolor: 'action.hover', borderRadius: 1 }}/>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Box key={i} sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite', height: '64px', bgcolor: 'action.hover', borderRadius: 1 }}/>
            ))}
          </Box>
        </Box>
      </DashboardLayout>
    );
  }

  if (attendanceError) {
    return (
      <MarkAttendanceReadFailure
        kind="attendance"
        onBack={() => void navigate("/attendance/tracker")}
        onRetry={() => void refetchAttendance()}
      />
    );
  }

  if (enrollmentsError) {
    return (
      <MarkAttendanceReadFailure
        kind="roster"
        onBack={() => void navigate("/attendance/tracker")}
        onRetry={() => void refetchEnrollments()}
      />
    );
  }

  if (!enrollments || enrollments.length === 0) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Button variant="outline" onClick={() => void navigate("/attendance/tracker")}>
            <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Back
          </Button>
          <Card>
            <CardContent sx={{ py: 6, textAlign: 'center' }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                No students enrolled in this class
              </Box>
            </CardContent>
          </Card>
        </Box>
      </DashboardLayout>
    );
  }

  const stats = {
    present: Object.values(attendance).filter((a) => a.status === "present").length,
    absent: Object.values(attendance).filter((a) => a.status === "absent").length,
    late: Object.values(attendance).filter((a) => a.status === "late").length,
    excused: Object.values(attendance).filter((a) => a.status === "excused").length,
  };
  const attendanceComplete = isAttendanceDraftComplete(attendance, studentIds);
  const unmarkedCount = studentIds.length - Object.values(stats).reduce((a, b) => a + b, 0);

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button variant="outline" size="icon" onClick={() => void navigate("/attendance/tracker")} aria-label="Go back to attendance">
              <ArrowBackIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
            </Button>
            <div>
              <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Mark Attendance</Box>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                {enrollments[0]?.class_sections?.name} - {formatDbDate(date, "EEEE, MMMM d, yyyy")}
              </Box>
            </div>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {!isOnline && (
              <Badge variant="destructive" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <WifiOffIcon sx={{ height: 12, width: 12 }} />
                Offline
              </Badge>
            )}
            {pendingCount > 0 && isOnline && (
              <Badge variant="secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CloudIcon sx={{ height: 12, width: 12 }} />
                {pendingCount} pending
              </Badge>
            )}
            <Button onClick={() => { Promise.resolve(handleSave()).catch((error: unknown) => { toast.error(error instanceof Error ? error.message : "Failed to save attendance"); }); }} disabled={isCreating || !attendanceComplete} sx={{ minHeight: '44px' }}>
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {isCreating ? "Saving..." : "Save Attendance"}
            </Button>
          </Box>
        </Box>

        {!isOnline && (
          <Alert>
            <WifiOffIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              You're currently offline. Your changes will be saved locally and synced automatically when you're back online.
            </AlertDescription>
          </Alert>
        )}

        {!attendanceComplete && (
          <Alert>
            <AlertDescription>
              {unmarkedCount} student{unmarkedCount === 1 ? " is" : "s are"} not marked.
              Mark every student before saving this register.
            </AlertDescription>
          </Alert>
        )}

        <AttendanceStatsCards enrollmentCount={enrollments.length} stats={stats} />

        {/* Quick Actions */}
        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="outline" size="sm" onClick={() => handleMarkAll("present")} sx={{ minHeight: '44px' }}>
                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16, color: 'success.main' }} />
                Mark All Present
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleMarkAll("absent")} sx={{ minHeight: '44px' }}>
                <PersonOffIcon sx={{ mr: 1, height: 16, width: 16, color: 'error.main' }} />
                Mark All Absent
              </Button>
            </Box>
          </CardContent>
        </Card>

        <AttendanceTable
          enrollments={enrollments}
          attendance={attendance}
          onStatusChange={handleStatusChange}
          onRemarksChange={handleRemarksChange}
        />
      </Box>

      <ConflictResolutionDialog
        open={conflictDialogOpen}
        onClose={() => setConflictDialogOpen(false)}
        onResolve={(resolution, merged) => { Promise.resolve(handleConflictResolution(resolution, merged)).catch(() => { toast.error("Failed to resolve the attendance conflict"); }); }}
        conflictData={conflictData}
      />
    </DashboardLayout>
  );
};

export default MarkAttendance;
