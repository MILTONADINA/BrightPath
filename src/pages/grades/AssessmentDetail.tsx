/**
 * Assessment Detail Page
 * View and manage individual assessment with workflow controls
 */

import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { format } from "date-fns";

type GradeStatus =
  | "draft"
  | "submitted"
  | "hod_verified"
  | "exam_verified"
  | "released";

export default function AssessmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: assessment, isLoading, refetch } = useQuery({
    queryKey: ["assessment-detail", id],
    queryFn: async () => {
      if (!id) throw new Error("No assessment ID");

      const { data, error } = await supabase
        .from("assessments")
        .select(
          `
          *,
          courses (
            id,
            name,
            code,
            department_id
          ),
          class_sections (
            id,
            name
          ),
          terms (
            id,
            name
          ),
          created_by_profile:profiles!assessments_created_by_fkey (
            full_name
          ),
          grades (count)
        `
        )
        .eq("id", id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Fetch grade statistics
  const { data: gradeStats } = useQuery({
    queryKey: ["assessment-grade-stats", id],
    queryFn: async () => {
      if (!id) return null;

      const { data: grades, error } = await supabase
        .from("grades")
        .select("score")
        .eq("assessment_id", id);

      if (error) throw error;
      if (!grades || grades.length === 0) {
        return { average: 0, passRate: 0, totalGrades: 0 };
      }

      const totalGrades = grades.length;
      const totalScore = grades.reduce((sum, grade) => sum + (grade.score || 0), 0);
      const averageScore = totalScore / totalGrades;

      const passingMarks = assessment?.passing_marks || 0;
      const passedCount = grades.filter((grade) => (grade.score || 0) >= passingMarks).length;
      const passRate = (passedCount / totalGrades) * 100;

      return {
        average: Math.round(averageScore * 10) / 10,
        passRate: Math.round(passRate * 10) / 10,
        totalGrades,
      };
    },
    enabled: !!id && !!assessment,
  });

  if (isLoading) {
    return (
      <DashboardLayout>
        <LoadingSpinner />
      </DashboardLayout>
    );
  }

  if (!assessment) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold mb-2">Assessment Not Found</h2>
          <p className="text-muted-foreground mb-4">
            The assessment you're looking for doesn't exist.
          </p>
          <Button onClick={() => navigate("/grades")}>
            <ArrowBackIcon className="mr-2 h-4 w-4" />
            Back to Grades
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const gradeCount = (assessment.grades as Array<{ count: number }>)?.[0]?.count || 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/grades")}
          >
            <ArrowBackIcon className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold">{assessment.name}</h1>
            <p className="text-muted-foreground">
              Assessment details and workflow management
            </p>
          </div>
          <Button onClick={() => navigate(`/grades/enter/${assessment.id}`)}>
            Enter Grades
          </Button>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Assessment Details */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Assessment Information</CardTitle>
              <CardDescription>Basic details about this assessment</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Assessment Type</p>
                  <p className="font-medium capitalize">
                    {assessment.assessment_type}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Date</p>
                  <div className="flex items-center gap-2">
                    <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">
                      {assessment.date
                        ? format(new Date(assessment.date), "MMM d, yyyy")
                        : "Not set"}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Course</p>
                  <div className="flex items-center gap-2">
                    <MenuBookIcon className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">
                      {assessment.courses?.name} ({assessment.courses?.code})
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Class</p>
                  <div className="flex items-center gap-2">
                    <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{assessment.class_sections?.name}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Total Marks</p>
                  <p className="font-medium">{assessment.total_marks}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Passing Marks</p>
                  <p className="font-medium">{assessment.passing_marks}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Term</p>
                  <p className="font-medium">{assessment.terms?.name}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Grades Entered</p>
                  <div className="flex items-center gap-2">
                    <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{gradeCount} students</p>
                  </div>
                </div>
              </div>

              {assessment.created_by_profile && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground">Created By</p>
                  <p className="font-medium">
                    {assessment.created_by_profile.full_name}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Grade Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Average Score</p>
                    <p className="text-2xl font-bold">
                      {gradeStats
                        ? `${gradeStats.average}/${assessment.total_marks}`
                        : "N/A"}
                    </p>
                    {gradeStats && gradeStats.totalGrades > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Based on {gradeStats.totalGrades} grades
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Pass Rate</p>
                    <p className="text-2xl font-bold">
                      {gradeStats ? `${gradeStats.passRate}%` : "N/A"}
                    </p>
                    {gradeStats && gradeStats.totalGrades > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Passing mark: {assessment.passing_marks}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Workflow Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Grade Workflow</CardTitle>
            <CardDescription>
              Manage the approval and release process for this assessment
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GradeWorkflowActions
              assessmentId={assessment.id}
              currentStatus={((assessment as { grade_status?: string }).grade_status || "draft") as GradeStatus}
              courseId={assessment.course_id || ""}
              departmentId={assessment.courses?.department_id}
              onStatusChange={() => refetch()}
            />
          </CardContent>
        </Card>

        {/* Workflow Comments */}
        {(assessment.hod_comments ||
          assessment.exam_comments ||
          assessment.release_comments) && (
          <Card>
            <CardHeader>
              <CardTitle>Workflow Comments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {assessment.hod_comments && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    HOD Comments
                  </p>
                  <p className="mt-1">{assessment.hod_comments}</p>
                </div>
              )}
              {assessment.exam_comments && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Exam Officer Comments
                  </p>
                  <p className="mt-1">{assessment.exam_comments}</p>
                </div>
              )}
              {assessment.release_comments && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Release Comments
                  </p>
                  <p className="mt-1">{assessment.release_comments}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
