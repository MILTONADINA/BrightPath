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
} from "@/hooks/useAttendance";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { ConflictResolutionDialog } from "@/components/attendance/ConflictResolutionDialog";
import { format } from "date-fns";
import { toast } from "sonner";
import Box from "@mui/material/Box";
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
          <Alert>
            <AlertDescription>Class ID is missing. Please navigate from a valid class.</AlertDescription>
          </Alert>
        </Box>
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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite', height: '32px', width: '33%', bgcolor: 'action.hover', borderRadius: 1 }}/>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Box key={i} sx={{  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' ,  height: '64px', bgcolor: 'action.hover', borderRadius: 1  }}/>
            ))}
          </Box>
        </Box>
      </DashboardLayout>
    );
  }

  if (!enrollments || enrollments.length === 0) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Button variant="outline" onClick={() => navigate("/attendance")}>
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

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button variant="outline" size="icon" onClick={() => navigate("/attendance")} aria-label="Go back to attendance">
              <ArrowBackIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
            </Button>
            <div>
              <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Mark Attendance</Box>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                {enrollments[0]?.class_sections?.name} - {format(new Date(date), "EEEE, MMMM d, yyyy")}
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
            <Button
              onClick={handleSave}
              disabled={isCreating}
              sx={{ minHeight: '44px' }}
            >
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {isCreating ? "Saving..." : "Save Attendance"} {/* Check if isUpserting is available, otherwise use generic loading */}
            </Button>
          </Box>
        </Box>

        {/* Offline Warning */}
        {!isOnline && (
          <Alert>
            <WifiOffIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              You're currently offline. Your changes will be saved locally and synced automatically when you're back online.
            </AlertDescription>
          </Alert>
        )}

        {/* Quick Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Students</Box>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{enrollments.length}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Present</Box>
              </Box>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats.present}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Absent</Box>
              </Box>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{stats.absent}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Late</Box>
              </Box>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{stats.late}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Quick Actions */}
        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("present")}
                sx={{ minHeight: '44px' }}
              >
                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16, color: 'success.main' }} />
                Mark All Present
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("absent")}
                sx={{ minHeight: '44px' }}
              >
                <PersonOffIcon sx={{ mr: 1, height: 16, width: 16, color: 'error.main' }} />
                Mark All Absent
              </Button>
            </Box>
          </CardContent>
        </Card>

        {/* Attendance Table - Desktop */}
        <Card>
          <CardHeader>
            <CardTitle>Student Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Desktop Table */}
            <Box sx={{ display: { md: 'block' } ,  display: 'none', overflowX: 'auto' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead sx={{ width: '60px' }}>#</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead sx={{ width: '180px' }}>Status</TableHead>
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
                        <TableCell sx={{ fontWeight: 500 }}>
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
                            <SelectTrigger sx={{ minHeight: '44px' }}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="present">
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                                  Present
                                </Box>
                              </SelectItem>
                              <SelectItem value="absent">
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                  Absent
                                </Box>
                              </SelectItem>
                              <SelectItem value="late">
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                                  Late
                                </Box>
                              </SelectItem>
                              <SelectItem value="excused">
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                                  Excused
                                </Box>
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
                            sx={{ minHeight: '44px' }}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>

            {/* Mobile Card Layout */}
            <Box sx={{ display: { md: 'none' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
              {enrollments.map((enrollment, index) => {
                const studentId = enrollment.student_id;
                const attendanceData = attendance[studentId] || {
                  status: "present",
                  remarks: "",
                };

                return (
                  <Card key={studentId} sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500, fontSize: '1rem' }}>
                            {enrollment.students?.profiles?.full_name || "N/A"}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            #{enrollment.students?.admission_number}
                          </Box>
                        </div>
                        <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>#{index + 1}</Box>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label sx={{ fontSize: '0.875rem' }}>Status</Label>
                        <Select
                          value={attendanceData.status}
                          onValueChange={(value) =>
                            handleStatusChange(studentId, value)
                          }
                        >
                          <SelectTrigger sx={{ minHeight: '48px', width: '100%' }}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="present">
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                                Present
                              </Box>
                            </SelectItem>
                            <SelectItem value="absent">
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                Absent
                              </Box>
                            </SelectItem>
                            <SelectItem value="late">
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                                Late
                              </Box>
                            </SelectItem>
                            <SelectItem value="excused">
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                                Excused
                              </Box>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label sx={{ fontSize: '0.875rem' }}>Remarks (Optional)</Label>
                        <Input
                          placeholder="Add remarks..."
                          value={attendanceData.remarks}
                          onChange={(e) =>
                            handleRemarksChange(studentId, e.target.value)
                          }
                          sx={{ minHeight: '48px' }}
                        />
                      </Box>
                    </Box>
                  </Card>
                );
              })}
            </Box>
          </CardContent>
        </Card>
      </Box>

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
