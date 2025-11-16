/**
 * Teacher Home Dashboard
 * Comprehensive dashboard for teachers with real-time data
 * Matches specification: Today's schedule, quick actions, recent activity, classes overview
 */

import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useTimetableSlots, useTeacherTimetable } from "@/hooks/useTimetable";
import { useAssessments, useTeacherAssessmentStats, useClassPerformanceOverview } from "@/hooks/useGrades";
import { useTeacherAttendanceStats } from "@/hooks/useAttendance";
import { useRecentTeacherActivity } from "@/hooks/useActivityFeed";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import {
  Users,
  ClipboardCheck,
  FileText,
  Calendar,
  Clock,
  BookOpen,
  MessageSquare,
  ArrowRight,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

export default function TeacherHome() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();

  // Get current day of week (0 = Sunday, 1 = Monday, etc.)
  const today = new Date();
  const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay(); // Convert Sunday (0) to 7 for ISO week

  // Get teacher's timetable for today
  const { data: todaySchedule, isLoading: scheduleLoading, error: scheduleError, refetch: refetchSchedule } = useTeacherTimetable(user?.id || "");

  // Filter to today's schedule
  type TimetableSlot = { day_of_week: number; [key: string]: unknown };
  const todaySlots = (todaySchedule || []).filter((slot: TimetableSlot) => slot.day_of_week === dayOfWeek);

  // Get teacher's classes (from timetable slots)
  const { data: teacherClasses, error: classesError, refetch: refetchClasses } = useQuery({
    queryKey: ["teacher-classes", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data: slots } = await supabase
        .from("timetable_slots")
        .select(`
          class_section_id,
          class_sections!inner(
            id,
            name,
            programs(name)
          ),
          courses(name, code)
        `)
        .eq("teacher_id", user.id);

      // Get unique classes
      type TimetableSlotWithClass = {
        class_section_id: string;
        class_sections?: { id: string; name?: string; programs?: { name?: string } | null } | null;
        courses?: { name?: string; code?: string } | null;
      };
      const uniqueClasses = new Map<string, { id: string; name: string; program?: string }>();
      (slots as TimetableSlotWithClass[] | null)?.forEach((slot: TimetableSlotWithClass) => {
        const classId = slot.class_section_id;
        if (!uniqueClasses.has(classId)) {
          uniqueClasses.set(classId, {
            id: classId,
            name: slot.class_sections?.name,
            program: slot.class_sections?.programs?.name,
            subject: slot.courses?.name,
            subjectCode: slot.courses?.code,
          });
        }
      });

      return Array.from(uniqueClasses.values());
    },
    enabled: !!user?.id,
  });

  // Get student count for teacher's classes
  const { data: studentCount, error: studentCountError } = useQuery({
    queryKey: ["teacher-student-count", user?.id],
    queryFn: async () => {
      if (!user?.id || !teacherClasses || teacherClasses.length === 0) return 0;

      type ClassItem = { id: string; [key: string]: unknown };
      const classIds = (teacherClasses as ClassItem[]).map((c: ClassItem) => c.id);
      const { count } = await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .in("class_section_id", classIds)
        .eq("status", "active");

      return count || 0;
    },
    enabled: !!user?.id && !!teacherClasses && teacherClasses.length > 0,
  });

  // Get pending assessments (not graded yet)
  const { data: assessments, isLoading: assessmentsLoading, error: assessmentsError } = useAssessments();
  type Assessment = { workflow_status?: string; [key: string]: unknown };
  const pendingAssessments = (assessments as Assessment[] | undefined)?.filter(
    (a: Assessment) => a.workflow_status === "draft" || a.workflow_status === "submitted"
  ) || [];

  // Use new hooks for teacher stats
  const { data: teacherAttendanceStats, isLoading: attendanceStatsLoading, error: attendanceStatsError } = useTeacherAttendanceStats(user?.id || "");
  const { data: teacherAssessmentStats, isLoading: assessmentStatsLoading, error: assessmentStatsError } = useTeacherAssessmentStats(user?.id || "");
  const { data: recentActivity, isLoading: activityLoading, error: activityError } = useRecentTeacherActivity(user?.id || "", 5);
  const { data: classPerformance, isLoading: classPerformanceLoading, error: classPerformanceError } = useClassPerformanceOverview(user?.id || "");

  // Get ungraded assessments count from stats
  const ungradedCount = teacherAssessmentStats?.ungradedSubmissions || 0;
  const pendingAttendance = teacherAttendanceStats?.pendingSessions || 0;

  const isLoading = scheduleLoading || assessmentsLoading || attendanceStatsLoading || assessmentStatsLoading || activityLoading || classPerformanceLoading;

  // Collect all errors
  const errors = [
    scheduleError,
    classesError,
    studentCountError,
    assessmentsError,
    attendanceStatsError,
    assessmentStatsError,
    activityError,
    classPerformanceError,
  ].filter(Boolean);

  // If critical error (schedule or classes), show error state
  const criticalError = scheduleError || classesError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (criticalError) {
    return (
      <ErrorState
        error={criticalError}
        title="Failed to load dashboard"
        message="We couldn't load your dashboard data. Please try again."
        retry={() => {
          if (scheduleError) refetchSchedule();
          if (classesError) refetchClasses();
        }}
      />
    );
  }

  // Get current period (if during school hours)
  const currentTime = today.getHours() * 60 + today.getMinutes();
  type TimetableSlotWithTime = { start_time: string; end_time: string; [key: string]: unknown };
  const currentPeriod = todaySlots.find((slot: TimetableSlotWithTime) => {
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const [endHour, endMin] = slot.end_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return currentTime >= startMinutes && currentTime <= endMinutes;
  });

  // Get next period
  const nextPeriod = todaySlots.find((slot: TimetableSlotWithTime) => {
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    return currentTime < startMinutes;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Dashboard"
        description="Manage your classes, attendance, and grading"
      />

      {/* Top Section: Today's Schedule Widget */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Today's Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          {currentPeriod && (
            <div className="mb-4 p-4 bg-primary/10 rounded-lg border-2 border-primary">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-5 w-5 text-primary" />
                <span className="font-semibold text-primary">Now</span>
              </div>
              <p className="text-lg font-medium">
                {currentPeriod.courses?.name || "Class"} - {currentPeriod.class_sections?.name}
              </p>
              <p className="text-sm text-muted-foreground">
                Room {currentPeriod.room_number || "TBD"} • {currentPeriod.start_time} - {currentPeriod.end_time}
              </p>
            </div>
          )}

          {nextPeriod && !currentPeriod && (
            <div className="mb-4 p-4 bg-accent/10 rounded-lg border border-accent">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-5 w-5 text-accent" />
                <span className="font-semibold">Next</span>
              </div>
              <p className="text-lg font-medium">
                {nextPeriod.courses?.name || "Class"} - {nextPeriod.class_sections?.name}
              </p>
              <p className="text-sm text-muted-foreground">
                Room {nextPeriod.room_number || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
              </p>
            </div>
          )}

          {todaySlots.length > 0 ? (
            <div className="space-y-2">
              {todaySlots.map((slot: TimetableSlotWithTime, index: number) => (
                <div
                  key={index}
                  className={`flex items-center justify-between p-3 border rounded-lg ${
                    currentPeriod?.id === slot.id ? "bg-primary/5 border-primary" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="text-sm font-mono bg-muted px-2 py-1 rounded">
                      {slot.start_time} - {slot.end_time}
                    </div>
                    <div>
                      <p className="font-medium">{slot.courses?.name || "Class"}</p>
                      <p className="text-sm text-muted-foreground">
                        {slot.class_sections?.name} • Room {slot.room_number || "TBD"}
                      </p>
                    </div>
                  </div>
                  {currentPeriod?.id === slot.id && (
                    <Badge variant="default">Current</Badge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No classes scheduled for today
            </p>
          )}

          <Button
            variant="outline"
            className="w-full mt-4"
            onClick={() => navigate("/timetable")}
          >
            View Full Timetable <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Button
          variant="outline"
          className="h-24 flex flex-col gap-2"
          onClick={() => navigate("/attendance")}
        >
          <ClipboardCheck className="h-6 w-6" />
          <span>Mark Attendance</span>
        </Button>
        <Button
          variant="outline"
          className="h-24 flex flex-col gap-2"
          onClick={() => navigate("/grades/entry")}
        >
          <FileText className="h-6 w-6" />
          <span>Enter Grades</span>
        </Button>
        <Button
          variant="outline"
          className="h-24 flex flex-col gap-2"
          onClick={() => navigate("/teacher/my-classes")}
        >
          <Users className="h-6 w-6" />
          <span>View My Classes</span>
        </Button>
        <Button
          variant="outline"
          className="h-24 flex flex-col gap-2"
          onClick={() => navigate("/communication?action=compose")}
        >
          <MessageSquare className="h-6 w-6" />
          <span>Send Message</span>
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">My Classes</CardTitle>
            <BookOpen className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teacherClasses?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {studentCount || 0} total students
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/attendance")}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Attendance to Mark</CardTitle>
            <ClipboardCheck className="h-5 w-5 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{attendanceToMark || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Sessions today</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/grades/entry")}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ungraded Assessments</CardTitle>
            <FileText className="h-5 w-5 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ungradedCount || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingAssessments.length} pending
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Today's Lessons</CardTitle>
            <Calendar className="h-5 w-5 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todaySlots.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Classes scheduled</p>
          </CardContent>
        </Card>
      </div>

      {/* Classes Overview */}
      <Card>
        <CardHeader>
          <CardTitle>My Classes</CardTitle>
          <CardDescription>Classes you're currently teaching</CardDescription>
        </CardHeader>
        <CardContent>
          {teacherClasses && teacherClasses.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {teacherClasses.map((classItem: { id: string; name?: string; [key: string]: unknown }) => (
                <Card key={classItem.id} className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate(`/teacher/my-classes?class=${classItem.id}`)}>
                  <CardHeader>
                    <CardTitle className="text-base">{classItem.name}</CardTitle>
                    <CardDescription>{classItem.program}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">{classItem.subject}</span>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/attendance?class=${classItem.id}`);
                          }}
                        >
                          <ClipboardCheck className="h-4 w-4 mr-1" />
                          Attendance
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/grades/entry?class=${classItem.id}`);
                          }}
                        >
                          <FileText className="h-4 w-4 mr-1" />
                          Grades
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No classes assigned yet</p>
              <p className="text-sm mt-2">Contact your administrator to be assigned to classes</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity & Class Performance */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Your recent teaching activities</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {activityError ? (
              <ErrorState
                error={activityError}
                title="Failed to load activity"
                message="Unable to load recent activity."
                className="min-h-[100px]"
              />
            ) : recentActivity && recentActivity.length > 0 ? (
              recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start gap-2 text-sm p-2 border rounded">
                  <div className="flex-1">
                    <p className="font-medium">{activity.metadata?.description || activity.action}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(activity.created_at), "MMM d, h:mm a")}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No recent activity</p>
            )}
            <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => navigate("/teacher/activity-log")}>
              View All Activity <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Class Performance Overview</CardTitle>
            <CardDescription>Average grades by class and subject</CardDescription>
          </CardHeader>
          <CardContent>
            {classPerformanceError ? (
              <ErrorState
                error={classPerformanceError}
                title="Failed to load performance data"
                message="Unable to load class performance overview."
                className="min-h-[100px]"
              />
            ) : classPerformance && classPerformance.length > 0 ? (
              <div className="space-y-2">
                {classPerformance.slice(0, 5).map((perf: { class_name?: string; average_score?: number; [key: string]: unknown }, index: number) => (
                  <div key={index} className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <p className="font-medium text-sm">{perf.class_name}</p>
                      <p className="text-xs text-muted-foreground">{perf.course_name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{perf.average_grade}%</p>
                      <Badge variant={perf.trend === "up" ? "default" : perf.trend === "down" ? "destructive" : "secondary"} className="text-xs">
                        {perf.trend}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="h-4 w-4 text-success" />
                <p>No performance data available yet</p>
              </div>
            )}
            <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => navigate("/teacher/analytics")}>
              View Detailed Analytics <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Pending Assessments */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Assessments</CardTitle>
          <CardDescription>Assessments requiring your attention</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingAssessments.length > 0 ? (
            <div className="space-y-2">
              {pendingAssessments.slice(0, 5).map((assessment: { id: string; title?: string; [key: string]: unknown }) => (
                <div key={assessment.id} className="flex items-center justify-between p-2 border rounded">
                  <div>
                    <p className="font-medium text-sm">{assessment.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {assessment.class_sections?.name} • {assessment.courses?.name}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/grades/entry?assessment=${assessment.id}`)}
                  >
                    Grade
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle className="h-4 w-4 text-success" />
              <p>All assessments are up to date</p>
            </div>
          )}
          <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => navigate("/assessments")}>
            View All Assessments <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
