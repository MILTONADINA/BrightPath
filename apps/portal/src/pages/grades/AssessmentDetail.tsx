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
import { fetchAssessmentWithRelations } from "@/lib/api/grades";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatDbDate } from "@/lib/db-calendar-date";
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
          <Button onClick={() => {
            if (error) {
              void refetch(); /* void: TanStack refetch does not reject by default */
            } else {
              void navigate("/grades/manager"); /* void: router navigation does not reject unhandled */
            }
          }}>
            {!error && <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} />}
            {error ? "Retry" : "Back to Grades"}
          </Button>
        </Box>
      </DashboardLayout>
    );
  }

  const gradeCount = (assessment.grade_count as number) || 0;
  // INV-CONTRACT-006: pass/fail is backend-authoritative. The detail endpoint
  // aggregates the complete cohort with its canonical max_marks rule; this UI
  // must not fetch a score page and choose a private passing threshold.
  const gradeStats = assessment.statistics
    ? {
        average: assessment.statistics.average,
        passRate: assessment.statistics.passRate,
        totalGrades: assessment.statistics.count,
      }
    : null;

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { void navigate("/grades/manager"); /* void: router navigation does not reject unhandled */ }}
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
          <Button onClick={() => { void navigate(`/teacher/grade-entry/${assessment.id}`); /* void: router navigation does not reject unhandled */ }}>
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
                    {assessment.type}
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Date</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {assessment.date
                        ? formatDbDate(assessment.date, "MMM d, yyyy")
                        : "Not set"}
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Subject</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {assessment.subject_name}
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>{assessment.class_name}</Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Marks</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{assessment.max_marks}</Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Passing Marks</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{assessment.passing_marks}</Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Term</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{assessment.term_name}</Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Grades Entered</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="p" sx={{ fontWeight: 500 }}>{gradeCount} students</Box>
                  </Box>
                </Box>
              </Box>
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
                        ? `${gradeStats.average}/${assessment.max_marks}`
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
                        Server-calculated across {gradeStats.totalGrades} grades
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
                (assessment as { status?: string }).status,
              )}
              courseId={(assessment.course_id as string) || ""}
              departmentId={undefined}
              onStatusChange={() => { void refetch(); /* void: TanStack refetch does not reject by default */ }}
            />
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
