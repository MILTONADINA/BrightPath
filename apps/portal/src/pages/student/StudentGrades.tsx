/**
 * Student Grades Page
 * View released grades and track progress
 */

import { useState, useMemo } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudentProfile, useStudentGrades, useStudentTerms } from "@/hooks/useStudentPortal";
import { useQuery } from "@tanstack/react-query";
import { fetchEffectiveGradeScale } from "@/lib/api/grades";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import { computeSubjectPerformance, computeOverallStats, letterFromScale } from "./gradeUtils";
import { GradesSummaryCards } from "./GradesSummaryCards";
import { formatDbDate } from "@/lib/db-calendar-date";

const StudentGrades = () => {

  useAuth();
  const [selectedTermId, setSelectedTermId] = useState<string>("all");

  const {
    data: studentData,
    isLoading: studentLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useStudentProfile();
  const {
    data: terms,
    isLoading: termsLoading,
    error: termsError,
    refetch: refetchTerms,
  } = useStudentTerms();
  const {
    data: grades,
    isLoading: gradesLoading,
    error: gradesError,
    refetch: refetchGrades,
  } = useStudentGrades(studentData?.id, selectedTermId);

  // Every letter on this page comes from the school's own bands. Failure is
  // NOT an empty scale: a rejection leaves `gradeBands` undefined and
  // letterFromScale returns null, so the page shows percentages rather than
  // inventing a ladder.
  const { data: gradeBands } = useQuery({
    queryKey: ["effective-grade-scale"],
    queryFn: fetchEffectiveGradeScale,
    staleTime: 10 * 60 * 1000,
  });

  const subjectPerformance = useMemo(() => {
    if (!grades) return [];
    return computeSubjectPerformance(grades, gradeBands);
  }, [grades, gradeBands]);

  const overallStats = useMemo(() => {
    return computeOverallStats(subjectPerformance, grades?.length || 0, gradeBands);
  }, [subjectPerformance, grades, gradeBands]);

  const isLoading = studentLoading || termsLoading || gradesLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
        </Box>
      </Box>
    );
  }

  const readError = profileError || termsError || gradesError;
  // INV-TRUTH-001: failed profile, term, or grade reads are not a missing
  // student, an empty term selector, or a genuine zero-grade result.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Grades & Progress"
          description="View your released grades and track progress"
        />
        <ErrorState
          error={readError}
          retry={() => void Promise.all([refetchProfile(), refetchTerms(), refetchGrades()])}
        />
      </Box>
    );
  }

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Grades & Progress"
          description="View your released grades and track progress"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Grades & Progress"
        description="View your released grades and track progress"
      />

      {/* Term Selector */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Term:</Box>
            <Select value={selectedTermId} onValueChange={setSelectedTermId}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="All Terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Overall Summary */}
      <GradesSummaryCards overallStats={overallStats} subjectCount={subjectPerformance.length} />

      {/* Subject Performance */}
      {subjectPerformance.length > 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {subjectPerformance.map((subject) => (
            <Card key={subject.subjectId}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MenuBookIcon sx={{ height: 20, width: 20 }} />
                      {subject.subjectName} ({subject.subjectCode})
                    </CardTitle>
                    <CardDescription>
                      Average: {subject.average}%
                      {subject.letterGrade ? ` | Grade: ${subject.letterGrade}` : ""}
                    </CardDescription>
                  </div>
                  {subject.letterGrade && (
                    <Badge variant={subject.average >= 50 ? "default" : "destructive"}>
                      {subject.letterGrade}
                    </Badge>
                  )}
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {subject.grades.map((grade) => {
                    const percentage = grade.assessments?.max_marks
                      ? (Number(grade.marks_obtained) / Number(grade.assessments.max_marks)) * 100
                      : 0;
                    const isPass = percentage >= 50;

                    return (
                      <Box
                        key={grade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>{grade.assessments?.name}</Box>
                            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {grade.assessments?.type}
                            </Badge>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                            <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                            {grade.assessments?.due_date &&
                              formatDbDate(grade.assessments.due_date, "MMM d, yyyy")}
                            {grade.assessments?.terms?.name && (
                              <span>| {grade.assessments.terms.name}</span>
                            )}
                          </Box>
                          {grade.remarks && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontStyle: 'italic' }}>
                              "{grade.remarks}"
                            </Box>
                          )}
                        </Box>
                        <Box sx={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>
                            {grade.marks_obtained}/{grade.assessments?.max_marks || 100}
                          </Box>
                          <Badge
                            variant={isPass ? "default" : "destructive"}
                            sx={{ fontSize: '0.75rem' }}
                          >
                            {(() => {
                              // Stored letter first, then the school's ladder,
                              // then nothing — never a locally invented band.
                              const letter =
                                grade.letter_grade ?? letterFromScale(percentage, gradeBands);
                              return letter
                                ? `${letter} (${Math.round(percentage)}%)`
                                : `${Math.round(percentage)}%`;
                            })()}
                          </Badge>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
                <Progress value={subject.average} sx={{ mt: 2, height: 8 }} />
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>No grades available yet</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Grades will appear here once they are released by your teachers.
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default StudentGrades;
