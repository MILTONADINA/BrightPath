/**
 * Student Home Dashboard
 * Comprehensive dashboard for students with real-time data
 * Matches specification: Today's timetable, grades summary, attendance summary, assignments, announcements
 */

import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import NotificationsIcon from "@mui/icons-material/Notifications";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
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
import { useStudentFeeSummary } from "@/hooks/use-finance";
import { useStudentAttendanceStats } from "@/hooks/use-attendance-stats";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

export default function StudentHome() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();

  // Get student record from profile
  const { data: studentData, isLoading: studentLoading, error: studentError } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      // student_enrollments uses class_section_id -> class_sections
      // class_sections references grade_levels (not programs)
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          admission_number,
          student_enrollments(
            id,
            class_section_id,
            class_sections(
              id,
              name,
              grade_levels(name)
            )
          )
        `)
        .eq("id", profile.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  const classId = studentData?.student_enrollments?.[0]?.class_section_id;
  const currentClass = studentData?.student_enrollments?.[0]?.class_sections?.name;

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
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const [endHour, endMin] = slot.end_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return currentTime >= startMinutes && currentTime <= endMinutes;
  });

  // Get next period
  const nextPeriod = todaySlots.find((slot: TimetableSlot) => {
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    return currentTime < startMinutes;
  });

  // Get student's courses count
  const { data: coursesCount } = useQuery({
    queryKey: ["student-courses", studentData?.id],
    queryFn: async () => {
      if (!studentData?.id || !profile?.tenant_id) return 0;

      const { data } = await supabase
        .from("terms")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_current", true)
        .maybeSingle();

      if (!data) return 0;

      const classId = studentData.student_enrollments?.[0]?.classes?.id;
      if (classId) {
        const { count } = await supabase
          .from('class_subjects')
          .select('id', { head: true, count: 'exact' })
          .eq('class_id', classId);
        return count || 0;
      }
      return 0;
    },
    enabled: !!studentData?.id && !!profile?.tenant_id,
  });

  // Get recent grades (only released)
  const { data: recentGrades } = useQuery({
    queryKey: ["student-recent-grades", studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];

      const { data: grades } = await supabase
        .from("grades")
        .select(`
          id,
          marks_obtained,
          letter_grade,
          subjects(id, name, code),
          assessments!inner(
            id,
            name,
            max_marks,
            due_date
          )
        `)
        .eq("student_id", studentData.id)
        .order("created_at", { ascending: false })
        .limit(5);

      // Map to expected format
      return (grades || []).map(grade => ({
        id: grade.id,
        score: grade.marks_obtained,
        grade: grade.letter_grade || undefined,
        subjects: grade.subjects,
        assessments: grade.assessments ? {
          id: grade.assessments.id,
          name: grade.assessments.name,
          total_marks: grade.assessments.max_marks,
          date: grade.assessments.due_date || undefined,
        } : null,
      }));
    },
    enabled: !!studentData?.id,
  });

  // Get attendance summary for current term
  const { data: attendanceStats } = useStudentAttendanceStats(studentData?.id || "");

  const attendanceSummary = attendanceStats ? {
    present: attendanceStats.present,
    absent: attendanceStats.absent,
    late: attendanceStats.late,
    rate: attendanceStats.attendanceRate
  } : { present: 0, absent: 0, late: 0, rate: 0 };

  // Use new hooks for assignments and announcements
  const { data: assignmentsData, isLoading: assignmentsLoading, error: assignmentsError } = useStudentAssignments(studentData?.id || "");
  const { data: announcements, isLoading: announcementsLoading, error: announcementsError } = useStudentAnnouncements(studentData?.id || "");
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
    <div className="space-y-6">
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
          <CardContent className="py-12 text-center">
            <ErrorIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground mb-4">
              Student profile not found
            </p>
            <p className="text-sm text-muted-foreground">
              This account may not be linked to a student profile. Please contact your administrator.
            </p>
          </CardContent>
        </Card>
      )}

      {studentLoading && !studentData && (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner />
        </div>
      )}

      {studentData && (
        <>
          {/* Top Section: Today's Timetable */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Today's Timetable
              </CardTitle>
              <CardDescription>{currentClass || "Your classes for today"}</CardDescription>
            </CardHeader>
            <CardContent>
              {currentPeriod && (
                <div className="mb-4 p-4 bg-primary/10 rounded-lg border-2 border-primary">
                  <div className="flex items-center gap-2 mb-2">
                    <AccessTimeIcon className="h-5 w-5 text-primary" />
                    <span className="font-semibold text-primary">Now</span>
                  </div>
                  <p className="text-lg font-medium">
                    {currentPeriod.subjects?.name || "Class"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Room {currentPeriod.room || "TBD"} • {currentPeriod.start_time} - {currentPeriod.end_time}
                  </p>
                </div>
              )}

              {nextPeriod && !currentPeriod && (
                <div className="mb-4 p-4 bg-accent/10 rounded-lg border border-accent">
                  <div className="flex items-center gap-2 mb-2">
                    <AccessTimeIcon className="h-5 w-5 text-accent" />
                    <span className="font-semibold">Next</span>
                  </div>
                  <p className="text-lg font-medium">
                    {nextPeriod.subjects?.name || "Class"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Room {nextPeriod.room || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
                  </p>
                </div>
              )}

              {todaySlots.length > 0 ? (
                <div className="space-y-2">
                  {todaySlots.map((slot: TimetableSlot, index: number) => (
                    <div
                      key={index}
                      className={`flex items-center justify-between p-3 border rounded-lg ${currentPeriod?.id === slot.id ? "bg-primary/5 border-primary" : ""
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-sm font-mono bg-muted px-2 py-1 rounded">
                          {slot.start_time} - {slot.end_time}
                        </div>
                        <div>
                          <p className="font-medium">{(slot.subjects as { name?: string } | null | undefined)?.name || "Class"}</p>
                          <p className="text-sm text-muted-foreground">
                            Room {slot.room || "TBD"} • Teacher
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
                View Full Timetable <ArrowForwardIcon className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          {/* Stats Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/student/grades")}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">My Courses</CardTitle>
                <MenuBookIcon className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{coursesCount || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Enrolled courses</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Today's Classes</CardTitle>
                <CalendarTodayIcon className="h-5 w-5 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{todaySlots.length}</div>
                <p className="text-xs text-muted-foreground mt-1">Scheduled classes</p>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/student/grades")}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Recent Grades</CardTitle>
                <DescriptionIcon className="h-5 w-5 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{recentGrades?.length || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Released grades</p>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/student/fees")}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Outstanding Fees</CardTitle>
                <AttachMoneyIcon className="h-5 w-5 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {outstandingFees && outstandingFees > 0 ? "Yes" : "No"}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {outstandingFees && outstandingFees > 0 ? "Payment required" : "All clear"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* My Grades Summary */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>My Grades</CardTitle>
                  <CardDescription>Latest released grades</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigate("/student/grades")}>
                  View All <ArrowForwardIcon className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {recentGrades && recentGrades.length > 0 ? (
                <div className="space-y-2">
                  {recentGrades.slice(0, 5).map((grade: { id: string; score?: number | string; grade?: string; subjects?: { name?: string } | null; assessments?: { name?: string; total_marks?: number | string | null; date?: string | null } | null }) => {
                    const percentage = grade.assessments?.total_marks && grade.score
                      ? Math.round((Number(grade.score) / Number(grade.assessments.total_marks)) * 100)
                      : 0;
                    return (
                      <div key={grade.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-medium">{grade.subjects?.name || "Subject"}</p>
                          <p className="text-sm text-muted-foreground">
                            {grade.assessments?.name || "Assessment"} • {grade.assessments?.date ? format(new Date(grade.assessments.date), "MMM d, yyyy") : "N/A"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-lg">{percentage}%</p>
                          <Badge variant="outline">{grade.grade || "N/A"}</Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No grades available yet</p>
                  <p className="text-sm mt-2">Grades will be published when results are released</p>
                </div>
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
              <div className="space-y-4">
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Attendance Rate</p>
                  <p className="text-4xl font-bold">{attendanceSummary?.rate || 0}%</p>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 bg-success/10 rounded-lg">
                    <p className="text-xl font-bold text-success">{attendanceSummary?.present || 0}</p>
                    <p className="text-xs text-muted-foreground mt-1">Present</p>
                  </div>
                  <div className="text-center p-3 bg-destructive/10 rounded-lg">
                    <p className="text-xl font-bold text-destructive">{attendanceSummary?.absent || 0}</p>
                    <p className="text-xs text-muted-foreground mt-1">Absent</p>
                  </div>
                  <div className="text-center p-3 bg-warning/10 rounded-lg">
                    <p className="text-xl font-bold text-warning">{attendanceSummary?.late || 0}</p>
                    <p className="text-xs text-muted-foreground mt-1">Late</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate("/student/attendance")}
                >
                  View Full Attendance History <ArrowForwardIcon className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Assignments & Announcements */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Assignments</CardTitle>
              </CardHeader>
              <CardContent>
                {assignments && (assignments.pending > 0 || assignments.submitted > 0) ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2 border rounded">
                      <span className="text-sm">Pending</span>
                      <Badge variant="destructive">{assignments.pending}</Badge>
                    </div>
                    <div className="flex items-center justify-between p-2 border rounded">
                      <span className="text-sm">Submitted</span>
                      <Badge variant="default">{assignments.submitted}</Badge>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircleIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No assignments at this time</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <NotificationsIcon className="h-5 w-5" />
                  Announcements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {announcements && announcements.length > 0 ? (
                  announcements.slice(0, 3).map((announcement: { id: string; subject?: string | null; created_at?: string | unknown }) => (
                    <div key={announcement.id} className="text-sm p-2 border rounded">
                      <p className="font-medium">{announcement.subject || "Announcement"}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {announcement.created_at ? format(new Date(announcement.created_at as string), "MMM d, yyyy") : "N/A"}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No recent announcements</p>
                )}
                <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => navigate("/student/announcements")}>
                  View All <ArrowForwardIcon className="ml-2 h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
