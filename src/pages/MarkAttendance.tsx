import { useState, useEffect } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Save, UserCheck, UserX, Clock, CheckCircle2 } from "lucide-react";
import {
  useCreateAttendanceSession,
  useBulkUpsertAttendance,
  useAttendanceSessions,
  useAttendanceRecords,
} from "@/hooks/useAttendance";
import { useClassEnrollments } from "@/hooks/useEnrollments";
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

  const date = searchParams.get("date") || new Date().toISOString().split("T")[0];
  const sessionType = searchParams.get("type") || "daily";

  const { data: enrollments, isLoading: enrollmentsLoading } = useClassEnrollments(classId!);
  const { data: existingSessions } = useAttendanceSessions(classId, date);
  const createSessionMutation = useCreateAttendanceSession();
  const bulkUpsertMutation = useBulkUpsertAttendance();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const { data: existingRecords } = useAttendanceRecords(sessionId || "");

  const [attendance, setAttendance] = useState<
    Record<string, { status: string; remarks: string }>
  >({});
  const [previousAttendance, setPreviousAttendance] = useState<
    Record<string, { status: string; remarks: string }>
  >({});

  // Check if session already exists for this class and date
  useEffect(() => {
    if (existingSessions && existingSessions.length > 0) {
      const session = existingSessions.find(
        (s) => s.session_type === sessionType
      );
      if (session) {
        setSessionId(session.id);
      }
    }
  }, [existingSessions, sessionType]);

  // Initialize attendance from existing records or default to present
  useEffect(() => {
    if (!enrollments) return;

    const initialAttendance: typeof attendance = {};

    enrollments.forEach((enrollment) => {
      const studentId = enrollment.student_id;
      const existingRecord = existingRecords?.find(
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
  }, [enrollments, existingRecords]);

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
      newAttendance[studentId].status = status;
    });
    setAttendance(newAttendance);
  };

  const handleSave = async () => {
    if (!classId) return;

    // Save previous state for undo
    setPreviousAttendance({ ...attendance });

    let currentSessionId = sessionId;

    // Create session if it doesn't exist
    if (!currentSessionId) {
      const session = await createSessionMutation.mutateAsync({
        class_section_id: classId,
        date,
        session_type: sessionType,
      });
      currentSessionId = session.id;
      setSessionId(session.id);
    }

    // Prepare attendance records
    const records = Object.entries(attendance).map(([studentId, data]) => ({
      session_id: currentSessionId!,
      student_id: studentId,
      status: data.status as any,
      remarks: data.remarks || null,
    }));

    try {
      await bulkUpsertMutation.mutateAsync(records);

      // Show success toast with undo option
      toast.success("Attendance saved successfully", {
        action: {
          label: "Undo",
          onClick: () => {
            setAttendance(previousAttendance);
            // Revert the save (would need to call API to revert, but for now just update UI)
            toast.info("Attendance reverted. Click Save again to confirm.");
          },
        },
        duration: 5000,
      });
    } catch (error) {
      toast.error("Failed to save attendance. Please try again.");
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
            <ArrowLeft className="mr-2 h-4 w-4" />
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
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Mark Attendance</h1>
              <p className="text-muted-foreground">
                {enrollments[0]?.class_sections?.name} - {format(new Date(date), "EEEE, MMMM d, yyyy")}
              </p>
            </div>
          </div>
          <Button
            onClick={handleSave}
            disabled={bulkUpsertMutation.isPending}
            className="min-h-[44px] touch-manipulation"
          >
            <Save className="mr-2 h-4 w-4" />
            {bulkUpsertMutation.isPending ? "Saving..." : "Save Attendance"}
          </Button>
        </div>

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
                <UserCheck className="h-4 w-4 text-success" />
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
                <UserX className="h-4 w-4 text-destructive" />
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
                <Clock className="h-4 w-4 text-warning" />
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
                <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                Mark All Present
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("absent")}
                className="min-h-[44px] touch-manipulation"
              >
                <UserX className="mr-2 h-4 w-4 text-destructive" />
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
                                  <UserCheck className="h-4 w-4 text-success" />
                                  Present
                                </div>
                              </SelectItem>
                              <SelectItem value="absent">
                                <div className="flex items-center gap-2">
                                  <UserX className="h-4 w-4 text-destructive" />
                                  Absent
                                </div>
                              </SelectItem>
                              <SelectItem value="late">
                                <div className="flex items-center gap-2">
                                  <Clock className="h-4 w-4 text-warning" />
                                  Late
                                </div>
                              </SelectItem>
                              <SelectItem value="excused">
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="h-4 w-4 text-blue-500" />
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
                                <UserCheck className="h-4 w-4 text-success" />
                                Present
                              </div>
                            </SelectItem>
                            <SelectItem value="absent">
                              <div className="flex items-center gap-2">
                                <UserX className="h-4 w-4 text-destructive" />
                                Absent
                              </div>
                            </SelectItem>
                            <SelectItem value="late">
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-warning" />
                                Late
                              </div>
                            </SelectItem>
                            <SelectItem value="excused">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4 text-blue-500" />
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
    </DashboardLayout>
  );
};

export default MarkAttendance;
