/**
 * Teacher Home Dashboard
 * Comprehensive dashboard for teachers with real-time data
 * Matches specification: Today's schedule, quick actions, recent activity, classes overview
 */

import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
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
import { useTeacherAttendanceStats } from "@/hooks/useAttendanceStats";
import { useRecentTeacherActivity } from "@/hooks/useActivityFeed";
import { format } from "date-fns";
import { useTeacherClasses } from "@/hooks/useTeacherPortal";
import Box from "@mui/material/Box";

export default function TeacherHome() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();

  // Get current day of week (0 = Sunday, 1 = Monday, etc.)
  const today = new Date();
  const dayOfWeekNum = today.getDay() === 0 ? 7 : today.getDay(); // Convert Sunday (0) to 7 for ISO week

  // Get teacher's timetable for today - useTeacherTimetable now handles staff lookup internally
  const { data: todaySchedule, isLoading: scheduleLoading, error: scheduleError, refetch: refetchSchedule } = useTeacherTimetable(user?.id || "");

  // Use new hooks for classes and student counts (aggregated in service)
  const { data: teacherClasses, error: classesError, refetch: refetchClasses } = useTeacherClasses();

  // Student count is now part of teacherClasses, calculate total
  const studentCount = teacherClasses?.reduce((acc, cls) => acc + cls.studentCount, 0) || 0;
  // Kept nil error for compatibility since it's now embedded in classesError
  const studentCountError = null;

  // Get pending assessments (not graded yet)
  const { data: assessments, isLoading: assessmentsLoading, error: assessmentsError } = useAssessments();
  type Assessment = { workflow_status?: string;[key: string]: unknown };
  const assessmentsArray = Array.isArray(assessments) ? assessments : [];
  const pendingAssessments = assessmentsArray.filter(
    (a: Assessment) => a.workflow_status === "draft" || a.workflow_status === "submitted"
  );

  // Use new hooks for teacher stats
  const { data: teacherAttendanceStats, isLoading: attendanceStatsLoading, error: attendanceStatsError } = useTeacherAttendanceStats(user?.id || "");
  const { data: teacherAssessmentStats, isLoading: assessmentStatsLoading, error: assessmentStatsError } = useTeacherAssessmentStats(user?.id || "");
  const { data: recentActivity, isLoading: activityLoading, error: activityError } = useRecentTeacherActivity(user?.id || "", 5);
  const { data: classPerformance, isLoading: classPerformanceLoading, error: classPerformanceError } = useClassPerformanceOverview(user?.id || "");

  // Get ungraded assessments count from stats
  const ungradedCount = teacherAssessmentStats?.ungradedSubmissions || 0;
  const pendingAttendance = teacherAttendanceStats?.pendingSessions || 0;
  const attendanceToMark = pendingAttendance; // Alias for backward compatibility

  // Show header immediately to prevent test flakiness - don't block on loading
  // Collect all errors for potential display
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

  // Only block on critical error if we have no data at all
  const criticalError = (scheduleError || classesError) && !todaySchedule && !teacherClasses && !scheduleLoading;

  // Get current period (if during school hours)
  const currentTime = today.getHours() * 60 + today.getMinutes();
  type TimetableSlotWithTime = { start_time: string; end_time: string; day_of_week?: number;[key: string]: unknown };
  
  // Filter today's slots from the schedule
  const todaySlots: TimetableSlotWithTime[] = (todaySchedule || []).filter(
    (slot: TimetableSlotWithTime) => slot.day_of_week === dayOfWeekNum
  );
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
            if (scheduleError) refetchSchedule();
            if (classesError) refetchClasses();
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

          {/* Top Section: Today's Schedule Widget */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Today's Schedule
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentPeriod && (
                <Box sx={{ mb: 2, p: 2, borderRadius: '8px', borderColor: 'primary.main' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <AccessTimeIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                    <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>Now</Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
                    {currentPeriod.subjects?.name || "Class"} - {currentPeriod.classes?.name}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Room {currentPeriod.room || "TBD"} • {currentPeriod.start_time} - {currentPeriod.end_time}
                  </Box>
                </Box>
              )}

              {nextPeriod && !currentPeriod && (
                <Box sx={{ mb: 2, p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <AccessTimeIcon className="text-accent" sx={{ height: 20, width: 20 }} />
                    <Box component="span" sx={{ fontWeight: 600 }}>Next</Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
                    {nextPeriod.subjects?.name || "Class"} - {nextPeriod.classes?.name}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Room {nextPeriod.room || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
                  </Box>
                </Box>
              )}

              {todaySlots.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {todaySlots.map((slot: TimetableSlotWithTime, index: number) => (
                    <div
                      key={index}
                      className={`flex items-center justify-between p-3 border rounded-lg ${currentPeriod?.id === slot.id ? "bg-primary/5 border-primary" : ""
                        }`}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box sx={{  fontFamily: 'monospace' ,  fontSize: '0.875rem', bgcolor: 'action.hover', px: 1, py: 0.5, borderRadius: 1  }}>
                          {slot.start_time} - {slot.end_time}
                        </Box>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{slot.subjects?.name || "Class"}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {slot.classes?.name} • Room {slot.room || "TBD"}
                          </Box>
                        </div>
                      </Box>
                      {currentPeriod?.id === slot.id && (
                        <Badge variant="default">Current</Badge>
                      )}
                    </div>
                  ))}
                </Box>
              ) : (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 2 }}>
                  No classes scheduled for today
                </Box>
              )}

              <Button
                variant="outline"
                sx={{ width: '100%', mt: 2 }}
                onClick={() => navigate("/timetable")}
              >
                View Full Timetable <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Button
              variant="outline"
              sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/teacher/attendance")}
            >
              <AssignmentTurnedInIcon sx={{ height: 24, width: 24 }} />
              <span>Mark Attendance</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/teacher/grade-entry")}
            >
              <DescriptionIcon sx={{ height: 24, width: 24 }} />
              <span>Enter Grades</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/teacher/my-classes")}
            >
              <PeopleIcon sx={{ height: 24, width: 24 }} />
              <span>View My Classes</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/communication?action=compose")}
            >
              <ChatIcon sx={{ height: 24, width: 24 }} />
              <span>Send Message</span>
            </Button>
          </Box>

          {/* Stats Cards */}
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>My Classes</CardTitle>
                <MenuBookIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{teacherClasses?.length || 0}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  {studentCount || 0} total students
                </Box>
              </CardContent>
            </Card>

            <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/teacher/attendance")}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Attendance to Mark</CardTitle>
                <AssignmentTurnedInIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceToMark || 0}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Sessions today</Box>
              </CardContent>
            </Card>

            <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/teacher/grade-entry")}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Ungraded Assessments</CardTitle>
                <DescriptionIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{ungradedCount || 0}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  {pendingAssessments.length} pending
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Lessons</CardTitle>
                <CalendarTodayIcon className="text-accent" sx={{ height: 20, width: 20 }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{todaySlots.length}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Classes scheduled</Box>
              </CardContent>
            </Card>
          </Box>

          {/* Classes Overview */}
          <Card>
            <CardHeader>
              <CardTitle>My Classes</CardTitle>
              <CardDescription>Classes you're currently teaching</CardDescription>
            </CardHeader>
            <CardContent>
              {teacherClasses && teacherClasses.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {teacherClasses.map((classItem: { id: string; name?: string;[key: string]: unknown }) => (
                    <Card key={classItem.id} sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate(`/teacher/my-classes?class=${classItem.id}`)}>
                      <CardHeader>
                        <CardTitle sx={{ fontSize: '1rem' }}>{classItem.name}</CardTitle>
                        <CardDescription>{classItem.gradeLevel}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{classItem.subject}</Box>
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/teacher/attendance?class=${classItem.id}`);
                              }}
                            >
                              <AssignmentTurnedInIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Attendance
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/teacher/grade-entry?class=${classItem.id}`);
                              }}
                            >
                              <DescriptionIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Grades
                            </Button>
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <p>No classes assigned yet</p>
                  <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Contact your administrator to be assigned to classes</Box>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity & Class Performance */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Your recent teaching activities</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {activityError ? (
                  <ErrorState
                    error={activityError}
                    title="Failed to load activity"
                    message="Unable to load recent activity."
                    sx={{ minHeight: '100px' }}
                  />
                ) : recentActivity && recentActivity.length > 0 ? (
                  recentActivity.map((activity) => (
                    <Box key={activity.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <Box sx={{ flex: 1 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{activity.metadata?.description || activity.action}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {format(new Date(activity.created_at), "MMM d, h:mm a")}
                        </Box>
                      </Box>
                    </Box>
                  ))
                ) : (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent activity</Box>
                )}
                <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/teacher/activity-log")}>
                  View All Activity <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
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
                    sx={{ minHeight: '100px' }}
                  />
                ) : classPerformance && classPerformance.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {classPerformance.slice(0, 5).map((perf: { class_name?: string; average_score?: number;[key: string]: unknown }, index: number) => (
                      <Box key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{perf.class_name}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{perf.course_name}</Box>
                        </div>
                        <Box sx={{ textAlign: 'right' }}>
                          <Box component="p" sx={{ fontWeight: 600 }}>{perf.average_grade}%</Box>
                          <Badge variant={perf.trend === "up" ? "default" : perf.trend === "down" ? "destructive" : "secondary"} sx={{ fontSize: '0.75rem' }}>
                            {perf.trend}
                          </Badge>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                    <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    <p>No performance data available yet</p>
                  </Box>
                )}
                <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/teacher/analytics")}>
                  View Detailed Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </Button>
              </CardContent>
            </Card>
          </Box>

          {/* Pending Assessments */}
          <Card>
            <CardHeader>
              <CardTitle>Pending Assessments</CardTitle>
              <CardDescription>Assessments requiring your attention</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingAssessments.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {pendingAssessments.slice(0, 5).map((assessment: { id: string; title?: string;[key: string]: unknown }) => (
                    <Box key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{assessment.name}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {assessment.classes?.name} • {assessment.subjects?.name}
                        </Box>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/teacher/grade-entry/${assessment.id}`)}
                      >
                        Grade
                      </Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <p>All assessments are up to date</p>
                </Box>
              )}
              <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/assessments")}>
                View All Assessments <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
