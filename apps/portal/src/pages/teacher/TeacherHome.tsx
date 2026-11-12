/**
 * Teacher Home Dashboard
 * Comprehensive dashboard for teachers with real-time data
 * Matches specification: Today's schedule, quick actions, recent activity, classes overview
 */

import { useAuth } from "@/contexts/AuthContext";
import { useTeacherTimetable } from "@/hooks/useTimetable";
import { dayNameToNumber } from "@/lib/api/timetable";
import type { Assessment as GradeAssessment } from "@/lib/api/grades";
import { useAssessments, useTeacherAssessmentStats, useClassPerformanceOverview } from "@/hooks/useGrades";
import { useTeacherAttendanceStats } from "@/hooks/useAttendanceStats";
import { useRecentTeacherActivity } from "@/hooks/useActivityFeed";
import { useTeacherClasses } from "@/hooks/useTeacherPortal";
import { useTenantTimetableClock } from "@/hooks/useTenantTimetableClock";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import { TodaySchedule, type TimetableSlotWithTime } from "./TeacherHomeTodaySchedule";
import { QuickActionsAndStats } from "./TeacherHomeQuickActions";
import { ClassesAndActivity } from "./TeacherHomeClassesActivity";

export default function TeacherHome() {
  const { user } = useAuth();

  const { weekday: dayOfWeekNum, minuteOfDay: currentTime } =
    useTenantTimetableClock();

  // Get teacher's timetable for today
  const { data: todaySchedule, isLoading: scheduleLoading, error: scheduleError, refetch: refetchSchedule } = useTeacherTimetable(user?.id || "");

  // Use new hooks for classes and student counts
  const { data: teacherClasses, error: classesError, refetch: refetchClasses } = useTeacherClasses();

  // Student count from teacherClasses
  const studentCount = teacherClasses?.reduce((acc, cls) => acc + cls.studentCount, 0) || 0;

  // Get pending assessments. The list rows carry the backend's
  // `workflow_status` column alongside the typed Assessment fields.
  const { data: assessments } = useAssessments();
  const assessmentsArray: Array<GradeAssessment & { workflow_status?: string | null }> =
    Array.isArray(assessments) ? assessments : [];
  const pendingAssessments = assessmentsArray.filter(
    (a) => a.workflow_status === "draft" || a.workflow_status === "submitted"
  );

  // Use new hooks for teacher stats
  const { data: teacherAttendanceStats } = useTeacherAttendanceStats(user?.id || "");
  const {
    data: teacherAssessmentStats,
    error: assessmentStatsError,
    isLoading: assessmentStatsLoading,
    refetch: refetchAssessmentStats,
  } = useTeacherAssessmentStats(user?.id || "");
  const { data: recentActivity, error: activityError } = useRecentTeacherActivity(user?.id || "", 5);
  const { data: classPerformance, error: classPerformanceError } = useClassPerformanceOverview(user?.id || "");

  const ungradedCount = teacherAssessmentStats?.ungradedSubmissions ?? null;
  const pendingAttendance = teacherAttendanceStats?.pendingSessions || 0;

  const criticalError = (scheduleError || classesError) && !todaySchedule && !teacherClasses && !scheduleLoading;

  // Backend stores the weekday as a name ("monday"); compare on the ISO number.
  const todaySlots: TimetableSlotWithTime[] = (todaySchedule || []).filter(
    (slot) => dayNameToNumber(slot.day_of_week) === dayOfWeekNum
  ).map((slot) => ({ ...slot, classes: slot.class_sections }));
  const currentPeriod = todaySlots.find((slot: TimetableSlotWithTime) => {
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const [endHour, endMin] = slot.end_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return currentTime >= startMinutes && currentTime <= endMinutes;
  });

  const nextPeriod = todaySlots.find((slot: TimetableSlotWithTime) => {
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    return currentTime < startMinutes;
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Teacher Dashboard"
        description="Manage your classes, attendance, and grading"
      />

      {criticalError && (
        <ErrorState
          error={criticalError}
          title="Failed to load dashboard"
          message="We couldn't load your dashboard data. Please try again."
          retry={() => {
            if (scheduleError) void refetchSchedule(); // void: react-query refetch does not reject by default
            if (classesError) void refetchClasses(); // void: react-query refetch does not reject by default
          }}
        />
      )}

      {scheduleLoading && !todaySchedule && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {!criticalError && (
        <>
          <TodaySchedule
            todaySlots={todaySlots}
            currentPeriod={currentPeriod}
            nextPeriod={nextPeriod}
          />

          <QuickActionsAndStats
            classCount={teacherClasses?.length || 0}
            studentCount={studentCount}
            attendanceToMark={pendingAttendance}
            ungradedCount={ungradedCount}
            assessmentStatsError={assessmentStatsError}
            assessmentStatsLoading={assessmentStatsLoading}
            retryAssessmentStats={() => void refetchAssessmentStats()}
            pendingAssessmentCount={pendingAssessments.length}
            todaySlotsCount={todaySlots.length}
          />

          <ClassesAndActivity
            teacherClasses={teacherClasses}
            recentActivity={recentActivity}
            activityError={activityError}
            classPerformance={classPerformance}
            classPerformanceError={classPerformanceError}
            pendingAssessments={pendingAssessments}
          />
        </>
      )}
    </Box>
  );
}
