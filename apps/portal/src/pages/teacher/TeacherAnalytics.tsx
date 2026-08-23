/**
 * Teacher Analytics Page
 * Lightweight insights for teacher's classes
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { teacherPortalService } from "@/lib/api/teacher-portal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { prodConsole } from "@/lib/production-logger";
import {
  OverallStatsCards,
  AssignmentCompletionCard,
  ClassPerformanceCard,
  type ClassPerformance,
} from "./TeacherAnalyticsComponents";

interface _AssignmentStats {
  total: number;
  graded: number;
  pending: number;
  submitted: number;
  overdue: number;
}

const TeacherAnalytics = () => {
  const { user, profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState<string>("all");

  const { data: teacherClasses, isLoading: classesLoading, error: classesError, refetch: refetchClasses } = useQuery({
    queryKey: ["teacher-analytics-classes", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const staffId = await teacherPortalService.getStaffId(user.id);
      if (!staffId) {
        prodConsole.warn("No staff record found for user");
        return [];
      }
      return teacherPortalService.getTeacherClassSubjects(staffId);
    },
    enabled: !!user?.id,
  });

  const { data: performanceData, isLoading: performanceLoading, error: performanceError, refetch: refetchPerformance } = useQuery({
    queryKey: ["teacher-class-performance", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id || !teacherClasses) return [];

      const performance: ClassPerformance[] = [];

      for (const combo of teacherClasses) {
        // Both reads are scoped to THIS class+subject. Fetching the tenant's
        // whole assessment list once and reusing it for every combo made every
        // row show the same numbers.
        const [enrollments, assessments] = await Promise.all([
          teacherPortalService.getClassEnrollments(combo.classId),
          teacherPortalService.getAssessments({
            classId: combo.classId,
            subjectId: combo.courseId,
          }),
        ]);
        const studentCount = enrollments.length;
        const totalAssessments = assessments.length;

        let averageScore = 0;
        let passRate = 0;
        let submissionRate = 0;

        if (assessments.length > 0) {
          const assessmentIds = assessments.map((a) => a.id);
          const grades = await teacherPortalService.getGradesForAssessments(assessmentIds);
          // A grade with no percentage (marks never entered) is not a zero —
          // averaging it in would drag the class average down for work that
          // simply has not been marked yet.
          const scored = grades.filter((g) => g.percentage != null);

          if (scored.length > 0) {
            // `percentage` already is 0-100 per row against that assessment's
            // own max_marks. The old code averaged RAW MARKS and divided by a
            // hardcoded 100, so an 18/20 (90%) was reported as 18% and counted
            // as a fail.
            const totalPercent = scored.reduce((sum, g) => sum + Number(g.percentage), 0);
            averageScore = Math.round(totalPercent / scored.length);
            passRate = Math.round(
              (scored.filter((g) => Number(g.percentage) >= 50).length / scored.length) * 100
            );
          }
          // Submission rate counts every returned grade row, marked or not —
          // an unmarked submission is still a submission. Guard the divisor:
          // a class with no enrolments would make this Infinity → NaN.
          const expected = studentCount * assessments.length;
          submissionRate = expected > 0 ? Math.round((grades.length / expected) * 100) : 0;
        }

        performance.push({
          classId: combo.classId,
          className: combo.className,
          courseName: combo.courseName,
          courseCode: combo.courseCode,
          studentCount,
          averageScore,
          passRate,
          totalAssessments,
          submissionRate: Math.min(submissionRate, 100),
        });
      }

      return performance;
    },
    enabled: !!user?.id && !!profile?.tenant_id && !!teacherClasses && teacherClasses.length > 0,
  });

  const { data: assignmentStats, isLoading: assignmentsLoading, error: assignmentsError, refetch: refetchAssignments } = useQuery({
    queryKey: ["teacher-assignment-stats", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return null;
      return teacherPortalService.getTeacherAssignmentStats(user.id, profile.tenant_id);
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  const overallStats = useMemo(() => {
    if (!performanceData || performanceData.length === 0) {
      return { avgScore: 0, avgPassRate: 0, totalStudents: 0, totalAssessments: 0 };
    }

    const totalStudents = performanceData.reduce((sum, p) => sum + p.studentCount, 0);
    const totalAssessments = performanceData.reduce((sum, p) => sum + p.totalAssessments, 0);
    const avgScore = Math.round(
      performanceData.reduce((sum, p) => sum + p.averageScore, 0) / performanceData.length
    );
    const avgPassRate = Math.round(
      performanceData.reduce((sum, p) => sum + p.passRate, 0) / performanceData.length
    );

    return { avgScore, avgPassRate, totalStudents, totalAssessments };
  }, [performanceData]);

  const filteredPerformance = useMemo(() => {
    if (!performanceData) return [];
    if (selectedClass === "all") return performanceData;
    return performanceData.filter((p) => p.classId === selectedClass);
  }, [performanceData, selectedClass]);

  const isLoading = classesLoading || performanceLoading || assignmentsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
        </Box>
      </Box>
    );
  }

  const readError = classesError || performanceError || assignmentsError;
  // INV-TRUTH-001: failed class/assignment analytics cannot become zero workload KPIs.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="My Analytics" description="Lightweight insights for your classes" />
        <ErrorState error={readError} retry={() => { void Promise.all([refetchClasses(), refetchPerformance(), refetchAssignments()]); }} />
      </Box>
    );
  }

  if (!teacherClasses || teacherClasses.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="My Analytics" description="Lightweight insights for your classes" />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No classes assigned. Analytics will appear once you are assigned to teach classes.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="My Analytics" description="Lightweight insights for your classes" />

      <OverallStatsCards stats={overallStats} />

      {assignmentStats && <AssignmentCompletionCard stats={assignmentStats} />}

      {/* Class Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Filter by Class:</Box>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="w-[250px]">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {teacherClasses?.map((combo) => (
                  <SelectItem key={`${combo.classId}-${combo.courseId}`} value={combo.classId}>
                    {combo.className} - {combo.courseName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      <ClassPerformanceCard filteredPerformance={filteredPerformance} />
    </Box>
  );
};

export default TeacherAnalytics;
