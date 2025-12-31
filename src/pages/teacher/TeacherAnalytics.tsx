/**
 * Teacher Analytics Page
 * Lightweight insights for teacher's classes
 */

import { useState, useMemo } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

interface AssignmentStats {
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

      // First get staff record for this user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (staffError || !staffRecord) {
        console.warn("No staff record found for user");
        return [];
      }

      const { data: entries, error } = await supabase
        .from("timetable_entries")
        .select(`
          class_id,
          subject_id,
          classes(id, name),
          subjects(id, name, code)
        `)
        .eq("teacher_id", staffRecord.id);

      if (error) throw error;

      type EntryData = {
        class_id: string;
        subject_id: string;
        classes?: { id: string; name?: string } | null;
        subjects?: { id: string; name?: string; code?: string } | null;
      };

      // Group by class-subject combo
      const combos = new Map<string, { classId: string; className: string; courseId: string; courseName: string; courseCode: string }>();
      (entries as EntryData[] | null)?.forEach((entry) => {
        if (entry.classes && entry.subjects) {
          const key = `${entry.class_id}-${entry.subject_id}`;
          if (!combos.has(key)) {
            combos.set(key, {
              classId: entry.class_id,
              className: entry.classes.name || "Unknown",
              courseId: entry.subject_id,
              courseName: entry.subjects.name || "Unknown",
              courseCode: entry.subjects.code || "",
            });
          }
        }
      });

      return Array.from(combos.values());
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
        const { data: enrollments } = await supabase
          .from("student_enrollments")
          .select("student_id")
          .eq("class_section_id", combo.classId)
          .eq("status", "active");

        const studentCount = enrollments?.length || 0;

        // Get assessment stats
        const { data: assessments } = await supabase
          .from("assessments")
          .select("id, max_marks")
          .eq("tenant_id", profile.tenant_id);
        // Note: assessments are currently global to term/tenant in DB schema

        const totalAssessments = assessments?.length || 0;

        // Get grades for pass rate and average
        let averageScore = 0;
        let passRate = 0;
        let submissionRate = 0;

        if (assessments && assessments.length > 0) {
          const assessmentIds = assessments.map((a) => a.id);
          const { data: grades } = await supabase
            .from("grades")
            .select("score, assessment_id")
            .in("assessment_id", assessmentIds);

          if (grades && grades.length > 0) {
            const totalScore = grades.reduce((sum, g) => sum + (Number(g.score) || 0), 0);
            const totalPossible = grades.length * 100; // Simplified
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

      const { data: assignments, error } = await supabase
        .from("assignments")
        .select(`
          id,
          status,
          due_date,
          assignment_submissions(status)
        `)
        .eq("created_by", user.id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      type Assignment = {
        id: string;
        status: string;
        due_date: string;
        assignment_submissions?: { status: string }[] | null;
      };

      const stats: AssignmentStats = {
        total: assignments?.length || 0,
        graded: 0,
        pending: 0,
        submitted: 0,
        overdue: 0,
      };

      (assignments as Assignment[] | null)?.forEach((assignment) => {
        const isOverdue = new Date(assignment.due_date) < new Date();
        assignment.assignment_submissions?.forEach((sub) => {
          if (sub.status === "graded") stats.graded++;
          else if (sub.status === "submitted") stats.submitted++;
          else if (isOverdue) stats.overdue++;
          else stats.pending++;
        });
      });

      return stats;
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
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!teacherClasses || teacherClasses.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Analytics"
          description="Lightweight insights for your classes"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No classes assigned. Analytics will appear once you are assigned to teach classes.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Analytics"
        description="Lightweight insights for your classes"
      />

      {/* Overall Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.totalStudents}</div>
            <p className="text-xs text-muted-foreground">Across all classes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Score</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.avgScore}%</div>
            <Progress value={overallStats.avgScore} className="mt-2 h-1" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            <SchoolIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.avgPassRate}%</div>
            <Progress value={overallStats.avgPassRate} className="mt-2 h-1" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assessments</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.totalAssessments}</div>
            <p className="text-xs text-muted-foreground">Created this term</p>
          </CardContent>
        </Card>
      </div>

      {/* Assignment Completion */}
      {assignmentStats && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChartIcon className="h-5 w-5" />
              Assignment Completion
            </CardTitle>
            <CardDescription>Track student progress on assignments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="text-center p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold">{assignmentStats.total}</p>
                <p className="text-sm text-muted-foreground">Total Assignments</p>
              </div>
              <div className="text-center p-4 bg-green-100 rounded-lg">
                <p className="text-2xl font-bold text-green-700">{assignmentStats.graded}</p>
                <p className="text-sm text-green-600">Graded</p>
              </div>
              <div className="text-center p-4 bg-yellow-100 rounded-lg">
                <p className="text-2xl font-bold text-yellow-700">{assignmentStats.submitted}</p>
                <p className="text-sm text-yellow-600">Awaiting Grading</p>
              </div>
              <div className="text-center p-4 bg-red-100 rounded-lg">
                <p className="text-2xl font-bold text-red-700">{assignmentStats.overdue}</p>
                <p className="text-sm text-red-600">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Class Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">Filter by Class:</span>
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
          </div>
        </CardContent>
      </Card>

      {/* Class Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUpIcon className="h-5 w-5" />
            Class Performance
          </CardTitle>
          <CardDescription>Performance breakdown by class</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredPerformance.length > 0 ? (
            <div className="space-y-4">
              {filteredPerformance.map((perf, index) => (
                <div
                  key={`${perf.classId}-${perf.courseCode}-${index}`}
                  className="p-4 border rounded-lg"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold flex items-center gap-2">
                        <SchoolIcon className="h-4 w-4" />
                        {perf.className}
                      </h3>
                      <p className="text-sm text-muted-foreground flex items-center gap-2">
                        <MenuBookIcon className="h-3 w-3" />
                        {perf.courseName} ({perf.courseCode})
                      </p>
                    </div>
                    <Badge variant="outline">
                      <PeopleIcon className="h-3 w-3 mr-1" />
                      {perf.studentCount} students
                    </Badge>
                  </div>

                  <div className="grid gap-4 md:grid-cols-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Average Score</p>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">{perf.averageScore}%</span>
                        {perf.averageScore >= 70 ? (
                          <TrendingUpIcon className="h-4 w-4 text-green-600" />
                        ) : perf.averageScore >= 50 ? (
                          <TrendingUpIcon className="h-4 w-4 text-yellow-600" />
                        ) : (
                          <TrendingDownIcon className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                      <Progress value={perf.averageScore} className="h-1 mt-1" />
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground">Pass Rate</p>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">{perf.passRate}%</span>
                        {perf.passRate >= 80 ? (
                          <CheckCircleIcon className="h-4 w-4 text-green-600" />
                        ) : (
                          <ErrorIcon className="h-4 w-4 text-yellow-600" />
                        )}
                      </div>
                      <Progress value={perf.passRate} className="h-1 mt-1" />
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground">Submission Rate</p>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">{perf.submissionRate}%</span>
                      </div>
                      <Progress value={perf.submissionRate} className="h-1 mt-1" />
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground">Assessments</p>
                      <span className="text-lg font-bold">{perf.totalAssessments}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <BarChartIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No performance data available yet</p>
              <p className="text-sm mt-2">Create assessments and enter grades to see analytics</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TeacherAnalytics;
