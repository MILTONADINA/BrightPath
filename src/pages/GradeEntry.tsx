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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <Alert>
          <AlertDescription>
            Assessment ID is missing. Please navigate from a valid assessment.
          </AlertDescription>
        </Alert>
      </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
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
                    .catch(() => {});
                }
              }}
              aria-label="Go back to grades"
            >
              <ArrowBackIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
            </Button>
            <div>
              <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{assessment.name}</Box>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                {assessment.class_sections?.name} -{" "}
                {assessment.courses?.name || "General"}
              </Box>
            </div>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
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
              variant="outline"
              onClick={handleExport}
              disabled={!existingGrades || existingGrades.length === 0}
            >
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Export
            </Button>
            <Button
              variant="outline"
              onClick={() => setImportDialogOpen(true)}
              disabled={!students.length}
            >
              <FileUp sx={{ mr: 1, height: 16, width: 16 }} />
              Import
            </Button>
            <Button
              variant="outline"
              onClick={() => handleSaveGrades(false)}
              disabled={bulkUpsertMutation.isPending}
            >
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {bulkUpsertMutation.isPending ? "Saving..." : "Save Draft"}
            </Button>
            {assessment?.workflow_status === "draft" && (
              <Button
                onClick={() => handleSaveGrades(true)}
                disabled={
                  bulkUpsertMutation.isPending || updateStatusMutation.isPending
                }
              >
                <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                {updateStatusMutation.isPending
                  ? "Submitting..."
                  : "Submit for Verification"}
              </Button>
            )}
          </Box>
        </Box>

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
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  {assessment.workflow_status === "draft" && (
                    <>
                      <AccessTimeIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Draft</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Grades being entered
                        </Box>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "submitted" && (
                    <>
                      <SendIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Submitted</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Awaiting HOD verification
                        </Box>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "hod_verified" && (
                    <>
                      <CheckCircleIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>HOD Verified</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Awaiting Exam Officer verification
                        </Box>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "exam_verified" && (
                    <>
                      <VerifiedUserIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Exam Verified</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Awaiting Principal release
                        </Box>
                      </div>
                    </>
                  )}
                  {assessment.workflow_status === "released" && (
                    <>
                      <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Released</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Visible to students and parents
                        </Box>
                      </div>
                    </>
                  )}
                </Box>
                {assessment.workflow_status !== "released" && (
                  <GradeWorkflowActions
                    assessmentId={assessmentId!}
                    currentStatus={assessment.workflow_status as GradeStatus}
                    courseId={assessment.course_id || ""}
                    departmentId={assessment.courses?.department_id}
                  />
                )}
              </Box>
            </CardContent>
          </Card>
        )}

        {/* Offline Warning */}
        {!isOnline && (
          <Alert>
            <WifiOffIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              You're currently offline. Your changes will be saved locally and
              synced automatically when you're back online.
            </AlertDescription>
          </Alert>
        )}

        {/* Assessment Info & Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardDescription>Total Marks</CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assessment.total_marks}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardDescription>Passing Marks</CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {assessment.passing_marks || "N/A"}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardDescription>Average Score</CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stats?.average.toFixed(1) || "0"}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardDescription>Passed</CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                {stats?.passed || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardDescription>Failed</CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                {stats?.failed || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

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
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                No students enrolled in this class
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead sx={{ width: '60px' }}>#</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead sx={{ width: '120px' }}>Score</TableHead>
                    <TableHead sx={{ width: '80px' }}>Grade</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead sx={{ width: '80px' }}>Status</TableHead>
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
                        <TableCell sx={{ fontWeight: 500 }}>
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
                            sx={{ width: '100%' }}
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
                            sx={{ width: '100%' }}
                          />
                        </TableCell>
                        <TableCell>
                          {gradeData.score !== null ? (
                            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                          ) : (
                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              Pending
                            </Box>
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
      </Box>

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
