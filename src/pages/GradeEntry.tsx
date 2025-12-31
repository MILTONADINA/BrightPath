import { useState, useEffect, useCallback } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CalculateIcon from "@mui/icons-material/Calculate";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloudIcon from "@mui/icons-material/Cloud";
import DownloadIcon from "@mui/icons-material/Download";
import SaveIcon from "@mui/icons-material/Save";
import SendIcon from "@mui/icons-material/Send";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  useAssessment,
  useAssessmentGrades,
  useBulkUpsertGrades,
  calculateLetterGrade,
  useAssessmentStats,
  useUpdateAssessmentStatus,
} from "@/hooks/useGrades";
import { calculateGrade } from "@/lib/grades/autoCalculate";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { Textarea } from "@/components/ui/textarea";
import { GradeImportDialog } from "@/components/grades/GradeImportDialog";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import { exportAssessmentGrades } from "@/lib/exportUtils";
import { toast } from "sonner";
import type { GradeStatus } from "@/types/common";

const GradeEntry = () => {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();

  // All hooks must be called before any early returns
  const { data: assessment, isLoading: assessmentLoading } = useAssessment(
    assessmentId || ""
  );
  const { data: existingGrades, isLoading: gradesLoading } =
    useAssessmentGrades(assessmentId || "");
  const { data: enrollments, isLoading: enrollmentsLoading } =
    useClassEnrollments(assessment?.class_id || "");
  const { data: stats } = useAssessmentStats(assessmentId || "");
  const bulkUpsertMutation = useBulkUpsertGrades();
  const updateStatusMutation = useUpdateAssessmentStatus();
  const { isOnline, queueOperation, pendingCount } = useOfflineSync();

  const [grades, setGrades] = useState<
    Record<
      string,
      {
        score: number | null;
        grade: string;
        remarks: string;
      }
    >
  >({});
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);

  // Initialize grades from existing data or enrollments
  useEffect(() => {
    if (!enrollments || !assessment || !assessmentId) return;

    const initialGrades: typeof grades = {};

    enrollments.forEach((enrollment) => {
      const studentId = enrollment.student_id;
      const existingGrade = existingGrades?.find(
        (g) => g.student_id === studentId
      );

      if (existingGrade) {
        initialGrades[studentId] = {
          score: existingGrade.score,
          grade: existingGrade.grade || "",
          remarks: existingGrade.remarks || "",
        };
      } else {
        initialGrades[studentId] = {
          score: null,
          grade: "",
          remarks: "",
        };
      }
    });

    setGrades(initialGrades);
  }, [enrollments, existingGrades, assessment, assessmentId]);

  const handleScoreChange = (studentId: string, score: string) => {
    const scoreValue = score === "" ? null : parseFloat(score);

    if (scoreValue !== null && assessment?.total_marks) {
      // Calculate percentage
      const percentage = (scoreValue / assessment.total_marks) * 100;

      // Use auto-calculation for letter grade
      const { grade } = calculateGrade(percentage);

      setGrades({
        ...grades,
        [studentId]: {
          ...grades[studentId],
          score: scoreValue,
          grade: grade,
        },
      });
    } else {
      setGrades({
        ...grades,
        [studentId]: {
          ...grades[studentId],
          score: scoreValue,
          grade: "",
        },
      });
    }
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setGrades({
      ...grades,
      [studentId]: {
        ...grades[studentId],
        remarks,
      },
    });
  };

  const handleSaveDraft = useCallback(async () => {
    if (!assessmentId) return;

    const gradesToSave = Object.entries(grades)
      .filter(
        ([_, gradeData]) =>
          gradeData.score !== null && gradeData.score !== undefined
      )
      .map(([studentId, gradeData]) => {
        // Type guard to ensure score is not null
        if (gradeData.score === null || gradeData.score === undefined) {
          throw new Error(`Invalid score for student ${studentId}`);
        }
        return {
          assessment_id: assessmentId,
          student_id: studentId,
          score: gradeData.score,
          grade: gradeData.grade,
          remarks: gradeData.remarks || null,
        };
      });

    if (gradesToSave.length === 0) {
      return; // No grades to save
    }

    // If offline, queue the operation
    if (!isOnline) {
      queueOperation({
        type: "create",
        table: "grades",
        data: gradesToSave,
      });
      toast.info("Grades saved offline", {
        description: "Will sync when back online",
      });
      return;
    }

    try {
      await bulkUpsertMutation.mutateAsync(gradesToSave);

      // Ensure assessment status is draft
      if (assessment?.workflow_status !== "draft") {
        await updateStatusMutation.mutateAsync({
          id: assessmentId,
          status: "draft",
        });
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      if (
        !navigator.onLine ||
        (error instanceof Error && error.message?.includes("fetch"))
      ) {
        queueOperation({
          type: "create",
          table: "grades",
          data: gradesToSave,
        });
        toast.info("Network error - saved offline");
      } else {
        toast.error(`Failed to save draft: ${errorMessage}`);
      }
    }
  }, [
    assessmentId,
    grades,
    isOnline,
    queueOperation,
    bulkUpsertMutation,
    assessment?.workflow_status,
    updateStatusMutation,
  ]);

  // Auto-save draft periodically
  useEffect(() => {
    if (!autoSaveEnabled || !assessmentId) return;

    const autoSaveTimer = setInterval(() => {
      const gradesToSave = Object.entries(grades).filter(
        ([_, gradeData]) => gradeData.score !== null
      );

      if (gradesToSave.length > 0) {
        handleSaveDraft();
      }
    }, 30000); // Auto-save every 30 seconds

    return () => clearInterval(autoSaveTimer);
  }, [grades, autoSaveEnabled, assessmentId, handleSaveDraft]);

  // Early return after all hooks
  if (!assessmentId) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Alert>
          <AlertDescription>
            Assessment ID is missing. Please navigate from a valid assessment.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const handleSaveGrades = async (submitForVerification = false) => {
    if (!assessmentId) return;

    const gradesToSave = Object.entries(grades)
      .filter(
        ([_, gradeData]) =>
          gradeData.score !== null && gradeData.score !== undefined
      )
      .map(([studentId, gradeData]) => {
        // Type guard to ensure score is not null
        if (gradeData.score === null || gradeData.score === undefined) {
          throw new Error(`Invalid score for student ${studentId}`);
        }
        return {
          assessment_id: assessmentId,
          student_id: studentId,
          score: gradeData.score,
          grade: gradeData.grade,
          remarks: gradeData.remarks || null,
        };
      });

    if (gradesToSave.length === 0) {
      toast.error("Please enter at least one grade");
      return;
    }

    // Check if all students have grades
    const totalStudents = enrollments?.length || 0;
    if (gradesToSave.length < totalStudents && submitForVerification) {
      const confirmed = window.confirm(
        `You have entered grades for ${gradesToSave.length} out of ${totalStudents} students. Do you want to submit for verification anyway?`
      );
      if (!confirmed) return;
    }

    // If offline, queue the operation
    if (!isOnline) {
      queueOperation({
        type: "create",
        table: "grades",
        data: gradesToSave,
      });
      if (submitForVerification) {
        queueOperation({
          type: "update",
          table: "assessments",
          data: {
            id: assessmentId,
            workflow_status: "submitted",
          },
        });
      }
      toast.success("Grades saved offline", {
        description: "Will sync when back online",
      });
      return;
    }

    try {
      await bulkUpsertMutation.mutateAsync(gradesToSave);

      if (submitForVerification) {
        await updateStatusMutation.mutateAsync({
          id: assessmentId,
          status: "submitted",
        });
        toast.success("Grades submitted for verification", {
          description: "Awaiting HOD verification",
        });
      } else {
        toast.success("Grades saved successfully");
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      if (
        !navigator.onLine ||
        (error instanceof Error && error.message?.includes("fetch"))
      ) {
        queueOperation({
          type: "create",
          table: "grades",
          data: gradesToSave,
        });
        toast.info("Network error - saved offline");
      } else {
        toast.error(`Failed to save grades: ${errorMessage}`);
      }
    }
  };

  const handleImportSuccess = (
    importedGrades: Array<{
      student_id: string;
      score: number;
      grade?: string;
      remarks?: string;
    }>
  ) => {
    const newGrades = { ...grades };

    importedGrades.forEach((grade) => {
      const letterGrade = calculateLetterGrade(
        grade.score,
        assessment?.total_marks || 100
      );
      newGrades[grade.student_id] = {
        score: grade.score,
        grade: letterGrade,
        remarks: grade.remarks || "",
      };
    });

    setGrades(newGrades);
  };

  const handleExport = () => {
    try {
      if (!existingGrades || existingGrades.length === 0) {
        toast.error("No grades to export");
        return;
      }
      exportAssessmentGrades(existingGrades, assessment, stats);
      toast.success("Grades exported successfully");
    } catch (error) {
      toast.error("Failed to export grades");
    }
  };

  const students =
    enrollments?.map((e) => ({
      id: e.student_id,
      name: e.students?.profiles?.full_name || "N/A",
      admissionNumber: e.students?.admission_number || "",
    })) || [];

  if (assessmentLoading || gradesLoading || enrollmentsLoading) {
    return (
      <DashboardLayout>
        <div>Loading...</div>
      </DashboardLayout>
    );
  }

  if (!assessment) {
    return (
      <DashboardLayout>
        <div>Assessment not found</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                try {
                  navigate("/grades");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[GradeEntry] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[GradeEntry] Logger import failed, error:",
                        error
                      )
                    );
                }
              }}
              aria-label="Go back to grades"
            >
              <ArrowBackIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">{assessment.name}</h1>
              <p className="text-muted-foreground">
                {assessment.class_sections?.name} -{" "}
                {assessment.courses?.name || "General"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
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
              variant="outline"
              onClick={handleExport}
              disabled={!existingGrades || existingGrades.length === 0}
            >
              <DownloadIcon className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button
              variant="outline"
              onClick={() => setImportDialogOpen(true)}
              disabled={!students.length}
            >
              <FileUp className="mr-2 h-4 w-4" />
              Import
            </Button>
            <Button
              variant="outline"
              onClick={() => handleSaveGrades(false)}
              disabled={bulkUpsertMutation.isPending}
            >
              <SaveIcon className="mr-2 h-4 w-4" />
              {bulkUpsertMutation.isPending ? "Saving..." : "Save Draft"}
            </Button>
            {assessment?.workflow_status === "draft" && (
              <Button
                onClick={() => handleSaveGrades(true)}
                disabled={
                  bulkUpsertMutation.isPending || updateStatusMutation.isPending
                }
              >
                <SendIcon className="mr-2 h-4 w-4" />
                {updateStatusMutation.isPending
                  ? "Submitting..."
                  : "Submit for Verification"}
              </Button>
            )}
          </div>
        </div>

        {/* Workflow Status */}
        {assessment && (
          <Card>
            <CardHeader>
              <CardTitle>Workflow Status</CardTitle>
              <CardDescription>
                Current status of this assessment
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {assessment.workflow_status === "draft" && (
                    <>
                      <AccessTimeIcon className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">Draft</p>
                        <p className="text-sm text-muted-foreground">
                          Grades being entered
                        </p>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "submitted" && (
                    <>
                      <SendIcon className="h-5 w-5 text-blue-500" />
                      <div>
                        <p className="font-medium">Submitted</p>
                        <p className="text-sm text-muted-foreground">
                          Awaiting HOD verification
                        </p>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "hod_verified" && (
                    <>
                      <CheckCircleIcon className="h-5 w-5 text-purple-500" />
                      <div>
                        <p className="font-medium">HOD Verified</p>
                        <p className="text-sm text-muted-foreground">
                          Awaiting Exam Officer verification
                        </p>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "exam_verified" && (
                    <>
                      <VerifiedUserIcon className="h-5 w-5 text-orange-500" />
                      <div>
                        <p className="font-medium">Exam Verified</p>
                        <p className="text-sm text-muted-foreground">
                          Awaiting Principal release
                        </p>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "released" && (
                    <>
                      <CheckCircleIcon className="h-5 w-5 text-green-500" />
                      <div>
                        <p className="font-medium">Released</p>
                        <p className="text-sm text-muted-foreground">
                          Visible to students and parents
                        </p>
                      </div>
                    </>
                  )}
                </div>
                {assessment.workflow_status !== "released" && (
                  <GradeWorkflowActions
                    assessmentId={assessmentId!}
                    currentStatus={assessment.workflow_status as GradeStatus}
                    courseId={assessment.course_id || ""}
                    departmentId={assessment.courses?.department_id}
                  />
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Offline Warning */}
        {!isOnline && (
          <Alert>
            <WifiOffIcon className="h-4 w-4" />
            <AlertDescription>
              You're currently offline. Your changes will be saved locally and
              synced automatically when you're back online.
            </AlertDescription>
          </Alert>
        )}

        {/* Assessment Info & Stats */}
        <div className="grid gap-4 md:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Marks</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{assessment.total_marks}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Passing Marks</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {assessment.passing_marks || "N/A"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Average Score</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {stats?.average.toFixed(1) || "0"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Passed</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">
                {stats?.passed || 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Failed</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">
                {stats?.failed || 0}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Grade Entry Table */}
        <Card>
          <CardHeader>
            <CardTitle>Enter Grades</CardTitle>
            <CardDescription>
              Enter scores for each student. Letter grades will be calculated
              automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!enrollments || enrollments.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No students enrolled in this class
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">#</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead className="w-[120px]">Score</TableHead>
                    <TableHead className="w-[80px]">Grade</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead className="w-[80px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.map((enrollment, index) => {
                    const studentId = enrollment.student_id;
                    const gradeData = grades[studentId] || {
                      score: null,
                      grade: "",
                      remarks: "",
                    };
                    const isPass =
                      gradeData.score !== null &&
                      assessment.passing_marks &&
                      gradeData.score >= assessment.passing_marks;

                    return (
                      <TableRow key={studentId}>
                        <TableCell>{index + 1}</TableCell>
                        <TableCell className="font-medium">
                          {enrollment.students?.profiles?.full_name || "N/A"}
                        </TableCell>
                        <TableCell>
                          {enrollment.students?.admission_number}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            max={assessment.total_marks || 100}
                            step="0.1"
                            value={gradeData.score ?? ""}
                            onChange={(e) =>
                              handleScoreChange(studentId, e.target.value)
                            }
                            placeholder="0"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              gradeData.score !== null
                                ? isPass
                                  ? "default"
                                  : "destructive"
                                : "secondary"
                            }
                          >
                            {gradeData.grade || "-"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Input
                            placeholder="Good, Excellent, Needs improvement..."
                            value={gradeData.remarks}
                            onChange={(e) =>
                              handleRemarksChange(studentId, e.target.value)
                            }
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell>
                          {gradeData.score !== null ? (
                            <CheckCircleIcon className="h-4 w-4 text-success" />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Pending
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Import Dialog */}
      <GradeImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        assessmentId={assessmentId!}
        totalMarks={assessment?.total_marks || 100}
        passingMarks={assessment?.passing_marks}
        students={students}
        onImportSuccess={handleImportSuccess}
      />
    </DashboardLayout>
  );
};

export default GradeEntry;
