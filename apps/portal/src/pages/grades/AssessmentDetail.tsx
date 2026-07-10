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
import { fetchAssessmentWithRelations, fetchAssessmentGradeScores } from "@/lib/api/grades";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import { toGradeStatus } from "./assessmentDetailTypes";

export default function AssessmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: assessment, isLoading, error, refetch } = useQuery({
    queryKey: ["assessment-detail", id],
    queryFn: async () => {
      if (!id) throw new Error("No assessment ID");
      return fetchAssessmentWithRelations(id);
    },
    enabled: !!id,
  });

  // Fetch grade statistics
  const { data: gradeStats } = useQuery({
    queryKey: ["assessment-grade-stats", id],
    queryFn: async () => {
      if (!id) return null;

      const scores = await fetchAssessmentGradeScores(id);
      if (!scores || scores.length === 0) {
        return { average: 0, passRate: 0, totalGrades: 0 };
      }

      const totalGrades = scores.length;
      const totalScore = scores.reduce((sum, s) => sum + (s.score || 0), 0);
      const averageScore = totalScore / totalGrades;

      const passingMarks = assessment?.passing_marks || 0;
      const passedCount = scores.filter((s) => (s.score || 0) >= passingMarks).length;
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

  if (error || !assessment) {
    return (
      <DashboardLayout>
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700, mb: 1, color: error ? 'error.main' : undefined }}>
            {error ? "Couldn't load assessment" : "Assessment Not Found"}
          </Box>
          <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
            {error ? ((error as Error)?.message || "Something went wrong. Please try again.") : "The assessment you're looking for doesn't exist."}
          </Box>
          <Button onClick={() => (error ? refetch() : navigate("/grades/manager"))}>
            {!error && <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} />}
            {error ? "Retry" : "Back to Grades"}
          </Button>
        </Box>
      </DashboardLayout>
    );
  }

  const gradeCount = (assessment.grades as Array<{ count: number }>)?.[0]?.count || 0;

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/grades/manager")}
          >
            <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Back
          </Button>
          <Box sx={{ flex: 1 }}>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{assessment.name}</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Assessment details and workflow management
            </Box>
          </Box>
          <Button onClick={() => navigate(`/teacher/grade-entry/${assessment.id}`)}>
            Enter Grades
          </Button>
        </Box>

        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Assessment Details */}
          <Card sx={{ gridColumn: { md: 'span 2' } }}>
            <CardHeader>
              <CardTitle>Assessment Information</CardTitle>
              <CardDescription>Basic details about this assessment</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Assessment Type</Box>
                  <Box component="p" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>
                    {assessment.assessment_type}
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Date</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {assessment.date
                        ? format(new Date(assessment.date), "MMM d, yyyy")
                        : "Not set"}
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Course</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {assessment.courses?.name} ({assessment.courses?.code})
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>{assessment.class_sections?.name}</Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Marks</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{assessment.total_marks}</Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Passing Marks</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{assessment.passing_marks}</Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Term</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{assessment.terms?.name}</Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Grades Entered</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>{gradeCount} students</Box>
                  </Box>
                </Box>
              </Box>

              {assessment.created_by_profile && (
                <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Created By</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {assessment.created_by_profile.full_name}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Card>
              <CardHeader>
                <CardTitle sx={{ fontSize: '1rem' }}>Grade Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Average Score</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {gradeStats
                        ? `${gradeStats.average}/${assessment.total_marks}`
                        : "N/A"}
                    </Box>
                    {gradeStats && gradeStats.totalGrades > 0 && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Based on {gradeStats.totalGrades} grades
                      </Box>
                    )}
                  </div>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Pass Rate</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {gradeStats ? `${gradeStats.passRate}%` : "N/A"}
                    </Box>
                    {gradeStats && gradeStats.totalGrades > 0 && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Passing mark: {assessment.passing_marks}
                      </Box>
                    )}
                  </div>
                </Box>
              </CardContent>
            </Card>
          </Box>
        </Box>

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
              currentStatus={toGradeStatus(
                (assessment as { grade_status?: string; status?: string }).grade_status ??
                  (assessment as { status?: string }).status,
              )}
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
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {assessment.hod_comments && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    HOD Comments
                  </Box>
                  <Box component="p" sx={{ mt: 0.5 }}>{assessment.hod_comments}</Box>
                </div>
              )}
              {assessment.exam_comments && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Exam Officer Comments
                  </Box>
                  <Box component="p" sx={{ mt: 0.5 }}>{assessment.exam_comments}</Box>
                </div>
              )}
              {assessment.release_comments && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Release Comments
                  </Box>
                  <Box component="p" sx={{ mt: 0.5 }}>{assessment.release_comments}</Box>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </Box>
    </DashboardLayout>
  );
}
