import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Save, CheckCircle2, Calculator, FileUp, Download } from "lucide-react";
import {
  useAssessment,
  useAssessmentGrades,
  useBulkUpsertGrades,
  calculateLetterGrade,
  useAssessmentStats,
} from "@/hooks/useGrades";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { Textarea } from "@/components/ui/textarea";
import { GradeImportDialog } from "@/components/grades/GradeImportDialog";
import { exportAssessmentGrades } from "@/lib/exportUtils";
import { toast } from "sonner";

const GradeEntry = () => {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();

  const { data: assessment, isLoading: assessmentLoading } = useAssessment(assessmentId!);
  const { data: existingGrades, isLoading: gradesLoading } = useAssessmentGrades(assessmentId!);
  const { data: enrollments, isLoading: enrollmentsLoading } = useClassEnrollments(
    assessment?.class_section_id || ""
  );
  const { data: stats } = useAssessmentStats(assessmentId!);
  const bulkUpsertMutation = useBulkUpsertGrades();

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

  // Initialize grades from existing data or enrollments
  useEffect(() => {
    if (!enrollments || !assessment) return;

    const initialGrades: typeof grades = {};

    enrollments.forEach((enrollment) => {
      const studentId = enrollment.student_id;
      const existingGrade = existingGrades?.find((g) => g.student_id === studentId);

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
  }, [enrollments, existingGrades, assessment]);

  const handleScoreChange = (studentId: string, score: string) => {
    const scoreValue = score === "" ? null : parseFloat(score);

    if (scoreValue !== null && assessment?.total_marks) {
      const letterGrade = calculateLetterGrade(scoreValue, assessment.total_marks);
      setGrades({
        ...grades,
        [studentId]: {
          ...grades[studentId],
          score: scoreValue,
          grade: letterGrade,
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

  const handleSaveGrades = async () => {
    if (!assessmentId) return;

    const gradesToSave = Object.entries(grades)
      .filter(([_, gradeData]) => gradeData.score !== null)
      .map(([studentId, gradeData]) => ({
        assessment_id: assessmentId,
        student_id: studentId,
        score: gradeData.score!,
        grade: gradeData.grade,
        remarks: gradeData.remarks || null,
      }));

    if (gradesToSave.length === 0) {
      alert("Please enter at least one grade");
      return;
    }

    await bulkUpsertMutation.mutateAsync(gradesToSave);
  };

  const handleImportSuccess = (importedGrades: unknown[]) => {
    const newGrades = { ...grades };

    importedGrades.forEach((grade) => {
      const letterGrade = calculateLetterGrade(grade.score, assessment?.total_marks || 100);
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

  const students = enrollments?.map(e => ({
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
            <Button variant="outline" size="icon" onClick={() => navigate("/grades")} aria-label="Go back to grades">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">{assessment.name}</h1>
              <p className="text-muted-foreground">
                {assessment.class_sections?.name} - {assessment.courses?.name || "General"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={!existingGrades || existingGrades.length === 0}
            >
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button
              variant="outline"
              onClick={() => setImportDialogOpen(true)}
              disabled={!students.length}
            >
              <FileUp className="mr-2 h-4 w-4" />
              Import from Excel
            </Button>
            <Button onClick={handleSaveGrades} disabled={bulkUpsertMutation.isPending}>
              <Save className="mr-2 h-4 w-4" />
              {bulkUpsertMutation.isPending ? "Saving..." : "Save All Grades"}
            </Button>
          </div>
        </div>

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
              <p className="text-2xl font-bold">{assessment.passing_marks || "N/A"}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Average Score</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats?.average.toFixed(1) || "0"}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Passed</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">{stats?.passed || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Failed</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">{stats?.failed || 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Grade Entry Table */}
        <Card>
          <CardHeader>
            <CardTitle>Enter Grades</CardTitle>
            <CardDescription>
              Enter scores for each student. Letter grades will be calculated automatically.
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
                        <TableCell>{enrollment.students?.admission_number}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            max={assessment.total_marks || 100}
                            step="0.1"
                            value={gradeData.score ?? ""}
                            onChange={(e) => handleScoreChange(studentId, e.target.value)}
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
                            onChange={(e) => handleRemarksChange(studentId, e.target.value)}
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell>
                          {gradeData.score !== null ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <span className="text-xs text-muted-foreground">Pending</span>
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
