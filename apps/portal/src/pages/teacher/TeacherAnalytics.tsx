/**
 * Teacher Analytics Page
 * Lightweight insights for teacher's classes
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import BarChartIcon from "@mui/icons-material/BarChart";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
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

interface ClassPerformance {
  classId: string;
  className: string;
  courseName: string;
  courseCode: string;
  studentCount: number;
  averageScore: number;
  passRate: number;
  totalAssessments: number;
  submissionRate: number;
}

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

  // Get teacher's classes via timetable_entries
  const { data: teacherClasses, isLoading: classesLoading } = useQuery({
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


  // Get class performance data
  const { data: performanceData, isLoading: performanceLoading } = useQuery({
    queryKey: ["teacher-class-performance", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id || !teacherClasses) return [];

      const performance: ClassPerformance[] = [];

      for (const combo of teacherClasses) {
        // Get student count
        const enrollments = await teacherPortalService.getClassEnrollments(combo.classId);
        const studentCount = enrollments.length;

        // Get assessment stats
        const assessments = await teacherPortalService.getAssessments(profile.tenant_id);
        const totalAssessments = assessments.length;

        // Get grades for pass rate and average
        let averageScore = 0;
        let passRate = 0;
        let submissionRate = 0;

        if (assessments.length > 0) {
          const assessmentIds = assessments.map((a) => a.id);
          const grades = await teacherPortalService.getGradesForAssessments(assessmentIds);

          if (grades.length > 0) {
            const totalScore = grades.reduce((sum, g) => sum + (Number(g.score) || 0), 0);
            const totalPossible = grades.length * 100;
            averageScore = Math.round((totalScore / totalPossible) * 100);
            passRate = Math.round((grades.filter((g) => Number(g.score) >= 50).length / grades.length) * 100);
            submissionRate = Math.round((grades.length / (studentCount * assessments.length)) * 100);
          }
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

  // Get assignment statistics
  const { data: assignmentStats, isLoading: assignmentsLoading } = useQuery({
    queryKey: ["teacher-assignment-stats", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return null;
      return teacherPortalService.getTeacherAssignmentStats(user.id, profile.tenant_id);
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Calculate overall stats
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

  // Filter by selected class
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

  if (!teacherClasses || teacherClasses.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Analytics"
          description="Lightweight insights for your classes"
        />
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
      <PageHeader
        title="My Analytics"
        description="Lightweight insights for your classes"
      />

      {/* Overall Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Total Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overallStats.totalStudents}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Across all classes</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Average Score</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overallStats.avgScore}%</Box>
            <Progress value={overallStats.avgScore} sx={{ mt: 1, height: 4 }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Pass Rate</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overallStats.avgPassRate}%</Box>
            <Progress value={overallStats.avgPassRate} sx={{ mt: 1, height: 4 }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Assessments</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overallStats.totalAssessments}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Created this term</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Assignment Completion */}
      {assignmentStats && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <BarChartIcon sx={{ height: 20, width: 20 }} />
              Assignment Completion
            </CardTitle>
            <CardDescription>Track student progress on assignments</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
              <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assignmentStats.total}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Assignments</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, bgcolor: '#dcfce7', borderRadius: 2 }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#15803d' }}>{assignmentStats.graded}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: '#16a34a' }}>Graded</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, bgcolor: '#fef9c3', borderRadius: 2 }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#a16207' }}>{assignmentStats.submitted}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: '#ca8a04' }}>Awaiting Grading</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, bgcolor: '#fee2e2', borderRadius: 2 }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#b91c1c' }}>{assignmentStats.overdue}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: '#dc2626' }}>Overdue</Box>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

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

      {/* Class Performance */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUpIcon sx={{ height: 20, width: 20 }} />
            Class Performance
          </CardTitle>
          <CardDescription>Performance breakdown by class</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredPerformance.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {filteredPerformance.map((perf, index) => (
                <Box
                  key={`${perf.classId}-${perf.courseCode}-${index}`}
                  sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Box>
                      <Box component="h3" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <SchoolIcon sx={{ height: 16, width: 16 }} />
                        {perf.className}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                        <MenuBookIcon sx={{ height: 12, width: 12 }} />
                        {perf.courseName} ({perf.courseCode})
                      </Box>
                    </Box>
                    <Badge variant="outline">
                      <PeopleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                      {perf.studentCount} students
                    </Badge>
                  </Box>

                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
                    <Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Average Score</Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.averageScore}%</Box>
                        {perf.averageScore >= 70 ? (
                          <TrendingUpIcon sx={{ height: 16, width: 16, color: "#388e3c" }} />
                        ) : perf.averageScore >= 50 ? (
                          <TrendingUpIcon sx={{ height: 16, width: 16, color: "#f57c00" }} />
                        ) : (
                          <TrendingDownIcon sx={{ height: 16, width: 16, color: "error.main" }} />
                        )}
                      </Box>
                      <Progress value={perf.averageScore} sx={{ height: 4, mt: 0.5 }} />
                    </Box>

                    <Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Pass Rate</Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.passRate}%</Box>
                        {perf.passRate >= 80 ? (
                          <CheckCircleIcon sx={{ height: 16, width: 16, color: "#388e3c" }} />
                        ) : (
                          <ErrorIcon sx={{ height: 16, width: 16, color: "#f57c00" }} />
                        )}
                      </Box>
                      <Progress value={perf.passRate} sx={{ height: 4, mt: 0.5 }} />
                    </Box>

                    <Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Submission Rate</Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.submissionRate}%</Box>
                      </Box>
                      <Progress value={perf.submissionRate} sx={{ height: 4, mt: 0.5 }} />
                    </Box>

                    <Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Assessments</Box>
                      <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.totalAssessments}</Box>
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <BarChartIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <p>No performance data available yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Create assessments and enter grades to see analytics</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default TeacherAnalytics;
