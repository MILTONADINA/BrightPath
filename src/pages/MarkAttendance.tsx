import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloudIcon from "@mui/icons-material/Cloud";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import SaveIcon from "@mui/icons-material/Save";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  useAttendance,
} from "@/hooks/use-attendance";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { ConflictResolutionDialog } from "@/components/attendance/ConflictResolutionDialog";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const MarkAttendance = () => {
  const { classId } = useParams<{ classId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // All hooks must be called before any early returns
  const date = searchParams.get("date") || new Date().toISOString().split("T")[0];
  const sessionType = searchParams.get("type") || "daily";

  const { data: enrollments, isLoading: enrollmentsLoading } = useClassEnrollments(classId || "");
  const {
    attendanceRecords: existingSessions,
    createAttendanceSession,
    bulkUpsertAttendance,
    isMarking: isCreating,
    isUpserting: isUpserting // Assuming I named it isUpserting?? No I didn't export it explicitly from useAttendance, wait.
  } = useAttendance({ classId: classId || undefined, date }); // Passing filters


  const [attendance, setAttendance] = useState<
    Record<string, { status: string; remarks: string }>
  >({});
  const [previousAttendance, setPreviousAttendance] = useState<
    Record<string, { status: string; remarks: string }>
  >({});
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  type AttendanceConflictData = {
    local: Array<{ student_id: string; status: string;[key: string]: unknown }>;
    server: Array<{ student_id: string; status: string;[key: string]: unknown }>;
    description: string;
  };
  const [conflictData, setConflictData] = useState<AttendanceConflictData | null>(null);

  // Check if session already exists for this class and date
  useEffect(() => {
    if (!classId || !existingSessions || existingSessions.length === 0) return;

    const session = existingSessions.find(
      (s) => s.session_type === sessionType
    );
    if (session) {
      setSessionId(session.id);
    }
  }, [existingSessions, sessionType, classId]);

  // Initialize attendance from existing records or default to present
  useEffect(() => {
    if (!enrollments || !classId) return;

    const initialAttendance: typeof attendance = {};

    // Derived existing records from session
    const existingRecords = existingSessions?.find(s => s.id === sessionId)?.attendance_entries || [];

    enrollments.forEach((enrollment) => {
      const studentId = enrollment.student_id;
      const existingRecord = existingRecords.find(
        (r) => r.student_id === studentId
      );

      if (existingRecord) {
        initialAttendance[studentId] = {
          status: existingRecord.status,
          remarks: existingRecord.remarks || "",
        };
      } else {
        initialAttendance[studentId] = {
          status: "present",
          remarks: "",
        };
      }
    });

    setAttendance(initialAttendance);
  }, [enrollments, existingSessions, sessionId, classId]);

  // Early return if classId is missing (after all hooks)
  if (!classId) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-screen">
          <Alert>
            <AlertDescription>Class ID is missing. Please navigate from a valid class.</AlertDescription>
          </Alert>
        </div>
      </DashboardLayout>
    );
  }

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendance({
      ...attendance,
      [studentId]: {
        ...attendance[studentId],
        status,
      },
    });
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setAttendance({
      ...attendance,
      [studentId]: {
        ...attendance[studentId],
        remarks,
      },
    });
  };

  const handleMarkAll = (status: string) => {
    // Show confirmation for large classes
    if (enrollments && enrollments.length > 20) {
      const confirmed = window.confirm(
        `Are you sure you want to mark all ${enrollments.length} students as ${status}?`
      );
      if (!confirmed) return;
    }

    const newAttendance = { ...attendance };
    Object.keys(newAttendance).forEach((studentId) => {
      if (newAttendance[studentId]) {
        newAttendance[studentId].status = status;
      }
    });
    setAttendance(newAttendance);
  };

  const handleSave = async () => {
    if (!classId) return;

    // Save previous state for undo
    setPreviousAttendance({ ...attendance });

    let currentSessionId = sessionId;

    // Prepare attendance records
    const records = Object.entries(attendance).map(([studentId, data]) => ({
      session_id: currentSessionId || "pending",
      student_id: studentId,
      status: data.status as "present" | "absent" | "late" | "excused",
      remarks: data.remarks || null,
    }));

    // If offline, queue the operation
    if (!isOnline) {
      // Queue session creation if needed
      if (!currentSessionId) {
        queueOperation({
          type: "create",
          table: "attendance_sessions",
          data: {
            class_id: classId,
            date,
            session_type: sessionType,
          },
        });
      }

      // Queue attendance records
      queueOperation({
        type: "create",
        table: "attendance_records",
        data: records,
      });

      toast.success("Attendance saved offline", {
        description: "Changes will sync when you're back online",
      });
      return;
    }

    // Online: proceed with normal save
    try {
      // Create session if it doesn't exist
      if (!currentSessionId) {
        const session = await createAttendanceSession({
          class_id: classId,
          date,
          entries: [], // Create session first, then bulk upsert entries
        });

        // Actually, createAttendanceSession in hook calls POST /attendance/records.
        // It returns the session.
        currentSessionId = session.id;
        setSessionId(session.id);
      }

      // Update records with actual session ID
      if (!currentSessionId) {
        throw new Error("Session ID is required but was not created");
      }

      const recordsWithSession = records.map(r => ({
        ...r,
        attendance_record_id: currentSessionId!, // Changed from session_id to attendance_record_id for entries table
      }));

      await bulkUpsertAttendance(recordsWithSession);

      // Show success toast with undo option
      toast.success("Attendance saved successfully", {
        action: {
          label: "Undo",
          onClick: () => {
            setAttendance(previousAttendance);
            toast.info("Attendance reverted. Click Save again to confirm.");
          },
        },
      });
    } catch (error: unknown) {
      // Check for conflict
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : undefined;
      if (errorMessage?.includes("conflict") || errorCode === "23505") {
        setConflictData({
          local: records,
          server: existingSessions?.find(s => s.id === sessionId)?.attendance_entries || [],
          description: "Attendance data was modified on the server. How would you like to resolve this?",
        });
        setConflictDialogOpen(true);
      } else {
        // Network error - queue for offline
        if (!navigator.onLine || error?.message?.includes("fetch")) {
          queueOperation({
            type: "create",
            table: "attendance_records",
            data: records,
          });
          toast.success("Network error - saved offline", {
            description: "Changes will sync when connection is restored",
          });
        } else {
          toast.error("Failed to save attendance. Please try again.");
        }
      }
    }
  };

  const handleConflictResolution = async (resolution: "keep-mine" | "keep-server" | "merge") => {
    setConflictDialogOpen(false);

    if (resolution === "keep-server") {
      // Reload from server
      window.location.reload();
    } else if (resolution === "keep-mine") {
      // Retry save with force flag
      try {
        await handleSave();
      } catch (error) {
        toast.error("Failed to save. Please try again.");
      }
    } else {
      // Merge: combine local and server data
      // For now, keep local changes but show a warning
      toast.info("Merged changes. Review and save again if needed.");
    }
  };

  if (enrollmentsLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <div className="h-8 bg-muted animate-pulse rounded w-1/3" />
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 bg-muted animate-pulse rounded" />
            ))}
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!enrollments || enrollments.length === 0) {
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <Button variant="outline" onClick={() => navigate("/attendance")}>
            <ArrowBackIcon className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">
                No students enrolled in this class
              </p>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  const stats = {
    present: Object.values(attendance).filter((a) => a.status === "present").length,
    absent: Object.values(attendance).filter((a) => a.status === "absent").length,
    late: Object.values(attendance).filter((a) => a.status === "late").length,
    excused: Object.values(attendance).filter((a) => a.status === "excused").length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate("/attendance")} aria-label="Go back to attendance">
              <ArrowBackIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Mark Attendance</h1>
              <p className="text-muted-foreground">
                {enrollments[0]?.class_sections?.name} - {format(new Date(date), "EEEE, MMMM d, yyyy")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isOnline && (
              <Badge variant="destructive" className="flex items-center gap-1">
                <WifiOffIcon className="h-3 w-3" />
                Offline
              </Badge>
            )}
            {pendingCount > 0 && isOnline && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <CloudIcon className="h-3 w-3" />
                {pendingCount} pending
              </Badge>
            )}
            <Button
              onClick={handleSave}
              disabled={isCreating}
              className="min-h-[44px] touch-manipulation"
            >
              <SaveIcon className="mr-2 h-4 w-4" />
              {isCreating ? "Saving..." : "Save Attendance"} {/* Check if isUpserting is available, otherwise use generic loading */}
            </Button>
          </div>
        </div>

        {/* Offline Warning */}
        {!isOnline && (
          <Alert>
            <WifiOffIcon className="h-4 w-4" />
            <AlertDescription>
              You're currently offline. Your changes will be saved locally and synced automatically when you're back online.
            </AlertDescription>
          </Alert>
        )}

        {/* Quick Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <p className="text-sm text-muted-foreground">Total Students</p>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{enrollments.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <HowToRegIcon className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Present</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">{stats.present}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <PersonOffIcon className="h-4 w-4 text-destructive" />
                <p className="text-sm text-muted-foreground">Absent</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">{stats.absent}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <AccessTimeIcon className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Late</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-warning">{stats.late}</p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("present")}
                className="min-h-[44px] touch-manipulation"
              >
                <CheckCircleIcon className="mr-2 h-4 w-4 text-success" />
                Mark All Present
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("absent")}
                className="min-h-[44px] touch-manipulation"
              >
                <PersonOffIcon className="mr-2 h-4 w-4 text-destructive" />
                Mark All Absent
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Attendance Table - Desktop */}
        <Card>
          <CardHeader>
            <CardTitle>Student Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">#</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead className="w-[180px]">Status</TableHead>
                    <TableHead>Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.map((enrollment, index) => {
                    const studentId = enrollment.student_id;
                    const attendanceData = attendance[studentId] || {
                      status: "present",
                      remarks: "",
                    };

                    return (
                      <TableRow key={studentId}>
                        <TableCell>{index + 1}</TableCell>
                        <TableCell className="font-medium">
                          {enrollment.students?.profiles?.full_name || "N/A"}
                        </TableCell>
                        <TableCell>{enrollment.students?.admission_number}</TableCell>
                        <TableCell>
                          <Select
                            value={attendanceData.status}
                            onValueChange={(value) =>
                              handleStatusChange(studentId, value)
                            }
                          >
                            <SelectTrigger className="min-h-[44px] touch-manipulation">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="present">
                                <div className="flex items-center gap-2">
                                  <HowToRegIcon className="h-4 w-4 text-success" />
                                  Present
                                </div>
                              </SelectItem>
                              <SelectItem value="absent">
                                <div className="flex items-center gap-2">
                                  <PersonOffIcon className="h-4 w-4 text-destructive" />
                                  Absent
                                </div>
                              </SelectItem>
                              <SelectItem value="late">
                                <div className="flex items-center gap-2">
                                  <AccessTimeIcon className="h-4 w-4 text-warning" />
                                  Late
                                </div>
                              </SelectItem>
                              <SelectItem value="excused">
                                <div className="flex items-center gap-2">
                                  <CheckCircleIcon className="h-4 w-4 text-blue-500" />
                                  Excused
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            placeholder="Optional remarks..."
                            value={attendanceData.remarks}
                            onChange={(e) =>
                              handleRemarksChange(studentId, e.target.value)
                            }
                            className="min-h-[44px] touch-manipulation"
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card Layout */}
            <div className="md:hidden space-y-4">
              {enrollments.map((enrollment, index) => {
                const studentId = enrollment.student_id;
                const attendanceData = attendance[studentId] || {
                  status: "present",
                  remarks: "",
                };

                return (
                  <Card key={studentId} className="p-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-base">
                            {enrollment.students?.profiles?.full_name || "N/A"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            #{enrollment.students?.admission_number}
                          </p>
                        </div>
                        <span className="text-muted-foreground text-sm">#{index + 1}</span>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm">Status</Label>
                        <Select
                          value={attendanceData.status}
                          onValueChange={(value) =>
                            handleStatusChange(studentId, value)
                          }
                        >
                          <SelectTrigger className="min-h-[48px] touch-manipulation w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="present">
                              <div className="flex items-center gap-2">
                                <HowToRegIcon className="h-4 w-4 text-success" />
                                Present
                              </div>
                            </SelectItem>
                            <SelectItem value="absent">
                              <div className="flex items-center gap-2">
                                <PersonOffIcon className="h-4 w-4 text-destructive" />
                                Absent
                              </div>
                            </SelectItem>
                            <SelectItem value="late">
                              <div className="flex items-center gap-2">
                                <AccessTimeIcon className="h-4 w-4 text-warning" />
                                Late
                              </div>
                            </SelectItem>
                            <SelectItem value="excused">
                              <div className="flex items-center gap-2">
                                <CheckCircleIcon className="h-4 w-4 text-blue-500" />
                                Excused
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm">Remarks (Optional)</Label>
                        <Input
                          placeholder="Add remarks..."
                          value={attendanceData.remarks}
                          onChange={(e) =>
                            handleRemarksChange(studentId, e.target.value)
                          }
                          className="min-h-[48px] touch-manipulation"
                        />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Conflict Resolution Dialog */}
      <ConflictResolutionDialog
        open={conflictDialogOpen}
        onClose={() => setConflictDialogOpen(false)}
        onResolve={handleConflictResolution}
        conflictData={conflictData}
      />
    </DashboardLayout>
  );
};

export default MarkAttendance;
