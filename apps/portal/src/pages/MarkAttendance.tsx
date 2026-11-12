import { useState, useEffect, useMemo, useRef } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SaveIcon from "@mui/icons-material/Save";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { ConflictResolutionDialog } from "@/components/attendance/ConflictResolutionDialog";
import { useNetworkStatus } from "@/hooks/useOffline";
import Box from "@mui/material/Box";
import { AttendanceTable, AttendanceStatsCards } from "./MarkAttendanceTable";
import { formatDbDate } from "@/lib/db-calendar-date";
import { useStableTenantDay } from "@/hooks/useStableTenantDay";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { toast } from "sonner";
import { MarkAttendanceReadFailure } from "./MarkAttendanceLoadState";
import { type AttendanceDraft, type AttendanceDraftStatus, type MarkedAttendanceStatus, isAttendanceDraftComplete } from "./attendance-marking-guard";
import { applyBulkStatus, isAttendanceBulkMarkingApproved, unmarkedStudentIds } from "./attendance-bulk-mark";
import { MarkAttendanceBulkControl } from "./MarkAttendanceBulkControl";
import { draftFromRoster } from "./attendance-configured-submit";
import { sessionVersionKey, useConfiguredAttendanceSession } from "./useConfiguredAttendanceSession";
import { MarkAttendanceConfiguredNotice } from "./MarkAttendanceConfiguredNotice";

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
  // FR-002: the server-issued roster (every learner UNMARKED) with its roster and
  // policy versions is the only capture path; there is no legacy fallback.
  const configured = useConfiguredAttendanceSession(classId || "", date, searchParams.get("session"));
  const { roster, session } = configured;

  const [attendance, setAttendance] = useState<AttendanceDraft>({});
  // BP-ATTENDANCE-BULK-001: the pre-bulk draft (undo) and the review hold.
  const [bulkUndo, setBulkUndo] = useState<AttendanceDraft | null>(null);
  const [bulkReviewPending, setBulkReviewPending] = useState(false);
  const studentIds = useMemo(() => roster?.map((entry) => entry.learner_id) ?? [], [roster]);
  // The class list must be the server roster; otherwise a learner would be unseen yet required.
  const rosterMismatch = useMemo(() => {
    if (!roster || !enrollments) return false;
    const listed = new Set(enrollments.map((enrollment) => enrollment.student_id));
    return listed.size !== studentIds.length || studentIds.some((id) => !listed.has(id));
  }, [roster, enrollments, studentIds]);

  // LB-18: the portal is online-only. Offline, Save is disabled; nothing is queued locally.
  const { isOnline } = useNetworkStatus();

  // Hydrate once per server roster version, so scrolling, focus or a refetch never re-marks anyone.
  const hydratedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!roster || !session) return;
    const key = sessionVersionKey(session);
    if (hydratedKey.current === key) return;
    hydratedKey.current = key;
    setAttendance(draftFromRoster(roster));
    setBulkUndo(null);
    setBulkReviewPending(false);
  }, [roster, session]);

  const handleSave = async () => {
    const result = await configured.submit(attendance);
    if (result.kind === "committed") toast.success("Attendance saved");
    else if (result.kind === "refused") toast.error(result.message);
  };

  const handleConflictResolution = (resolution: "keep-mine" | "keep-server" | "merge", merged?: Parameters<typeof configured.resolveConflict>[1]) => {
    const resolved = configured.resolveConflict(resolution, merged);
    if (!resolved) return;
    hydratedKey.current = resolved.versionKey;
    setAttendance(resolved.draft);
    setBulkUndo(null);
    toast.info("Review the register, then save again.");
  };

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
    setBulkUndo(null);
    setAttendance({ ...attendance, [studentId]: { ...attendance[studentId], status } });
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setAttendance({ ...attendance, [studentId]: { ...attendance[studentId], remarks } });
  };

  // Scope is announced and confirmed by MarkAttendanceBulkControl; this applies it
  // to the unmarked learners only and keeps the pre-bulk draft for undo.
  const handleBulkMark = (status: MarkedAttendanceStatus) => {
    setBulkUndo(attendance);
    setAttendance(applyBulkStatus(attendance, studentIds, status));
    setBulkReviewPending(true);
  };

  const handleBulkUndo = () => {
    if (bulkUndo) setAttendance(bulkUndo);
    setBulkUndo(null);
    setBulkReviewPending(false);
  };

  if ((tenantConfigLoading && !explicitDate) || enrollmentsLoading || configured.state === "loading") {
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

  if (configured.state === "error") {
    return (
      <MarkAttendanceReadFailure
        kind="attendance"
        onBack={() => void navigate("/attendance/tracker")}
        onRetry={() => window.location.reload()}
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
  const canSave = configured.state === "ready" && attendanceComplete && !rosterMismatch && !bulkReviewPending && isOnline;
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
            <Button onClick={() => { Promise.resolve(handleSave()).catch((error: unknown) => { toast.error(error instanceof Error ? error.message : "Failed to save attendance"); }); }} disabled={configured.isSubmitting || !canSave} sx={{ minHeight: '44px' }}>
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {configured.isSubmitting ? "Saving..." : "Save Attendance"}
            </Button>
          </Box>
        </Box>

        {!isOnline && (
          <Alert>
            <WifiOffIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              You're currently offline. Nothing is saved until you reconnect.
            </AlertDescription>
          </Alert>
        )}

        <MarkAttendanceConfiguredNotice state={configured.state} rosterMismatch={rosterMismatch} />

        {configured.state === "ready" && !attendanceComplete && (
          <Alert>
            <AlertDescription>
              {unmarkedCount} student{unmarkedCount === 1 ? " is" : "s are"} not marked.
              Mark every student before saving this register.
            </AlertDescription>
          </Alert>
        )}

        <AttendanceStatsCards enrollmentCount={enrollments.length} stats={stats} />

        {/* Quick Actions: bulk marking is absent unless the school approved it */}
        <MarkAttendanceBulkControl
          approved={isAttendanceBulkMarkingApproved()}
          unmarkedCount={unmarkedStudentIds(attendance, studentIds).length}
          undoAvailable={bulkUndo !== null}
          reviewPending={bulkReviewPending}
          onConfirm={handleBulkMark}
          onUndo={handleBulkUndo}
          onConfirmReview={() => setBulkReviewPending(false)}
        />

        <AttendanceTable
          enrollments={enrollments}
          attendance={attendance}
          onStatusChange={handleStatusChange}
          onRemarksChange={handleRemarksChange}
          enabledStatuses={configured.enabledStatuses}
        />
      </Box>

      <ConflictResolutionDialog
        open={configured.conflictData !== null}
        onClose={configured.dismissConflict}
        onResolve={handleConflictResolution}
        conflictData={configured.conflictData}
      />
    </DashboardLayout>
  );
};

export default MarkAttendance;
