/**
 * Student Home Dashboard
 * Comprehensive dashboard for students with real-time data
 * Matches specification: Today's timetable, grades summary, attendance summary, assignments, announcements
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentTimetable } from "@/hooks/useTimetable";
import { useStudentAssignments } from "@/hooks/useGrades";
import { useStudentAnnouncements } from "@/hooks/useCommunication";
import { useStudentFeeSummary } from "@/hooks/useFees";
import { useStudentAttendanceStats } from "@/hooks/useAttendanceStats";
import { format } from "date-fns";
import { useStudentProfile, useStudentCoursesCount, useStudentRecentGrades } from "@/hooks/useStudentPortal";
import Box from "@mui/material/Box";

export default function StudentHome() {
  const navigate = useNavigate();
  const { profile } = useAuth();

  // Get student record from profile
  const { data: studentData, isLoading: studentLoading, error: studentError } = useStudentProfile();

  const studentWithEnrollments = studentData as {
    student_enrollments?: Array<{
      class_sections?: { name?: string } | null;
    }>;
  } | undefined;
  const currentClass = studentWithEnrollments?.student_enrollments?.[0]?.class_sections?.name;

  // Get today's timetable
  const today = new Date();
  const dayOfWeekNum = today.getDay() === 0 ? 7 : today.getDay(); // Convert Sunday (0) to 7 for ISO week
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const todayDayName = dayNames[dayOfWeekNum === 7 ? 0 : dayOfWeekNum]; // Convert back to array index

  // Use new hooks for student data
  const { data: studentTimetable } = useStudentTimetable(studentData?.id || "");
  type TimetableSlot = {
    id?: string;
    day_of_week?: string; // Now a string like 'monday', 'tuesday', etc.
    start_time?: string;
    end_time?: string;
    subjects?: { name?: string } | null;
    room?: string | null;
    [key: string]: unknown;
  };
  const todaySlots = (studentTimetable || []).filter((slot: TimetableSlot) =>
    slot.day_of_week?.toLowerCase() === todayDayName
  ) as TimetableSlot[];

  // Get current period
  const currentTime = today.getHours() * 60 + today.getMinutes();
  const currentPeriod = todaySlots.find((slot: TimetableSlot) => {
    if (!slot.start_time || !slot.end_time) return false;
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const [endHour, endMin] = slot.end_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return currentTime >= startMinutes && currentTime <= endMinutes;
  });

  // Get next period
  const nextPeriod = todaySlots.find((slot: TimetableSlot) => {
    if (!slot.start_time) return false;
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    return currentTime < startMinutes;
  });

  // Get student's courses count
  const { data: coursesCount } = useStudentCoursesCount(studentData?.id);

  // Get recent grades (only released)
  const { data: recentGrades } = useStudentRecentGrades(studentData?.id);

  // Get attendance summary for current term
  const { data: attendanceStats } = useStudentAttendanceStats(studentData?.id || "");

  const attendanceSummary = attendanceStats ? {
    present: attendanceStats.present,
    absent: attendanceStats.absent,
    late: attendanceStats.late,
    rate: attendanceStats.attendanceRate
  } : { present: 0, absent: 0, late: 0, rate: 0 };

  // Use new hooks for assignments and announcements
  const { data: assignmentsData } = useStudentAssignments(studentData?.id || "");
  const { data: announcements } = useStudentAnnouncements(studentData?.id || "");
  const feeSummary = useStudentFeeSummary(studentData?.id || "");

  // Transform assignments data
  type Assignment = { status?: string;[key: string]: unknown };
  const assignments = assignmentsData ? {
    pending: (assignmentsData as Assignment[]).filter((a: Assignment) => a.status === "draft" || a.status === "submitted").length,
    submitted: (assignmentsData as Assignment[]).filter((a: Assignment) => a.status === "released").length,
  } : { pending: 0, submitted: 0 };

  // Get outstanding fees from fee summary
  const outstandingFees = feeSummary?.totalOutstanding || 0;

  // Show header immediately to prevent test flakiness - don't block on loading
  // Critical error if student data fails to load completely
  const criticalError = studentError && !studentData && !studentLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title={studentData ? `Welcome back, ${profile?.full_name || "Student"}!` : "Student Home"}
        description={studentData ? `Today is ${format(today, "EEEE, MMMM d, yyyy")}${currentPeriod ? ` • ${currentPeriod.subjects?.name || "Class"} (${currentPeriod.start_time} - ${currentPeriod.end_time})` : ""}` : "Your academic progress and schedule"}
      />

      {criticalError && (
        <ErrorState
          error={studentError}
          title="Failed to load dashboard"
          message="We couldn't load your student information. Please try again."
          retry={() => window.location.reload()}
        />
      )}

      {!studentData && !studentLoading && !criticalError && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
              Student profile not found
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              This account may not be linked to a student profile. Please contact your administrator.
            </Box>
          </CardContent>
        </Card>
      )}

      {studentLoading && !studentData && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {studentData && (
        <>
          {/* Top Section: Today's Timetable */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Today's Timetable
              </CardTitle>
              <CardDescription>{currentClass || "Your classes for today"}</CardDescription>
            </CardHeader>
            <CardContent>
              {currentPeriod && (
                <Box sx={{ mb: 2, p: 2, borderRadius: '8px', borderColor: 'primary.main' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <AccessTimeIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                    <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>Now</Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
                    {currentPeriod.subjects?.name || "Class"}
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
                    {nextPeriod.subjects?.name || "Class"}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Room {nextPeriod.room || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
                  </Box>
                </Box>
              )}

              {todaySlots.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {todaySlots.map((slot: TimetableSlot, index: number) => (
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
                          <Box component="p" sx={{ fontWeight: 500 }}>{(slot.subjects as { name?: string } | null | undefined)?.name || "Class"}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            Room {slot.room || "TBD"} • Teacher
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

          {/* Stats Cards */}
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/student/grades")}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>My Courses</CardTitle>
                <MenuBookIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{coursesCount || 0}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Enrolled courses</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Classes</CardTitle>
                <CalendarTodayIcon className="text-accent" sx={{ height: 20, width: 20 }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{todaySlots.length}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Scheduled classes</Box>
              </CardContent>
            </Card>

            <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/student/grades")}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Recent Grades</CardTitle>
                <DescriptionIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{recentGrades?.length || 0}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Released grades</Box>
              </CardContent>
            </Card>

            <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/student/fees")}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Outstanding Fees</CardTitle>
                <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {outstandingFees && outstandingFees > 0
                    ? `${outstandingFees.toLocaleString()}`
                    : "None"}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  {outstandingFees && outstandingFees > 0 ? "Payment required" : "All clear"}
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* My Grades Summary */}
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <CardTitle>My Grades</CardTitle>
                  <CardDescription>Latest released grades</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigate("/student/grades")}>
                  View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </Button>
              </Box>
            </CardHeader>
            <CardContent>
              {recentGrades && recentGrades.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {recentGrades.slice(0, 5).map((grade: { id: string; score?: number | string | null; grade?: string; subjects?: { name?: string } | null; assessments?: { name?: string; total_marks?: number | string | null; date?: string | null } | null }) => {
                    const percentage = grade.assessments?.total_marks && grade.score
                      ? Math.round((Number(grade.score) / Number(grade.assessments.total_marks)) * 100)
                      : 0;
                    return (
                      <Box key={grade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{grade.subjects?.name || "Subject"}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {grade.assessments?.name || "Assessment"} • {grade.assessments?.date ? format(new Date(grade.assessments.date), "MMM d, yyyy") : "N/A"}
                          </Box>
                        </div>
                        <Box sx={{ textAlign: 'right' }}>
                          <Box component="p" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>{percentage}%</Box>
                          <Badge variant="outline">{grade.grade || "N/A"}</Badge>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <p>No grades available yet</p>
                  <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Grades will be published when results are released</Box>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Attendance Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Summary</CardTitle>
              <CardDescription>This term attendance overview</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Attendance Rate</Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{attendanceSummary?.rate || 0}%</Box>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: '8px' }}>
                    <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'success.main' }}>{attendanceSummary?.present || 0}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Present</Box>
                  </Box>
                  <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: '8px' }}>
                    <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'error.main' }}>{attendanceSummary?.absent || 0}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Absent</Box>
                  </Box>
                  <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: '8px' }}>
                    <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'warning.main' }}>{attendanceSummary?.late || 0}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Late</Box>
                  </Box>
                </Box>
                <Button
                  variant="outline"
                  sx={{ width: '100%' }}
                  onClick={() => navigate("/student/attendance")}
                >
                  View Full Attendance History <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Assignments & Announcements */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader>
                <CardTitle>Assignments</CardTitle>
              </CardHeader>
              <CardContent>
                {assignments && (assignments.pending > 0 || assignments.submitted > 0) ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Pending</Box>
                      <Badge variant="destructive">{assignments.pending}</Badge>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Submitted</Box>
                      <Badge variant="default">{assignments.submitted}</Badge>
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                    <p>No assignments at this time</p>
                  </Box>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <NotificationsIcon sx={{ height: 20, width: 20 }} />
                  Announcements
                </CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {announcements && announcements.length > 0 ? (
                  announcements.slice(0, 3).map((announcement: { id: string; subject?: string | null; created_at?: string | unknown }) => (
                    <Box key={announcement.id} sx={{ fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{announcement.subject || "Announcement"}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        {announcement.created_at ? format(new Date(announcement.created_at as string), "MMM d, yyyy") : "N/A"}
                      </Box>
                    </Box>
                  ))
                ) : (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent announcements</Box>
                )}
                <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/student/announcements")}>
                  View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </Button>
              </CardContent>
            </Card>
          </Box>
        </>
      )}
    </Box>
  );
}
