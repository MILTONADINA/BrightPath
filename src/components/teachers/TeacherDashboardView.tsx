import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen,
  Users,
  Calendar,
  ClipboardCheck,
  Clock,
  TrendingUp,
  AlertCircle,
} from "lucide-react";

export function TeacherDashboardView() {
  // Mock data for teacher
  const teacherStats = {
    classesTeaching: 5,
    totalStudents: 180,
    pendingAssessments: 3,
    attendanceToMark: 2,
    averageClassPerformance: 76.5,
    upcomingLessons: 4,
  };

  const todaySchedule = [
    {
      time: "08:00 - 09:00",
      subject: "Mathematics",
      class: "Form 3 East",
      room: "Room 204",
      type: "lecture",
    },
    {
      time: "10:00 - 11:00",
      subject: "Mathematics",
      class: "Form 4 West",
      room: "Room 204",
      type: "revision",
    },
    {
      time: "14:00 - 15:00",
      subject: "Additional Mathematics",
      class: "Form 4 East",
      room: "Room 204",
      type: "practice",
    },
  ];

  const recentActivity = [
    {
      type: "grade",
      message: "Grades submitted for Form 3 East Mathematics Test",
      time: "2 hours ago",
    },
    {
      type: "attendance",
      message: "Attendance marked for Form 4 West",
      time: "5 hours ago",
    },
    {
      type: "assessment",
      message: "New assessment created: Mid-Term Exam",
      time: "1 day ago",
    },
  ];

  const classPerformance = [
    { class: "Form 4 East", average: 82, trend: "up", change: 5 },
    { class: "Form 4 West", average: 78, trend: "up", change: 3 },
    { class: "Form 3 East", average: 75, trend: "down", change: -2 },
    { class: "Form 3 West", average: 72, trend: "neutral", change: 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Teacher Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, Mr. Ochieng! Here's your overview for today.
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Classes Teaching</p>
                <p className="text-2xl font-bold mt-1">{teacherStats.classesTeaching}</p>
                <p className="text-xs text-muted-foreground">
                  {teacherStats.totalStudents} total students
                </p>
              </div>
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending Assessments</p>
                <p className="text-2xl font-bold text-warning mt-1">
                  {teacherStats.pendingAssessments}
                </p>
                <p className="text-xs text-muted-foreground">Need grading</p>
              </div>
              <ClipboardCheck className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Attendance to Mark</p>
                <p className="text-2xl font-bold text-destructive mt-1">
                  {teacherStats.attendanceToMark}
                </p>
                <p className="text-xs text-muted-foreground">Classes today</p>
              </div>
              <Calendar className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Schedule */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Today's Schedule
          </CardTitle>
          <CardDescription>Your lessons for today</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {todaySchedule.map((lesson, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="text-sm font-medium bg-primary/10 px-3 py-2 rounded">
                    {lesson.time}
                  </div>
                  <div>
                    <p className="font-medium">{lesson.subject}</p>
                    <p className="text-sm text-muted-foreground">
                      {lesson.class} • {lesson.room}
                    </p>
                  </div>
                </div>
                <Badge variant="outline">{lesson.type}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Class Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Class Performance
            </CardTitle>
            <CardDescription>Average performance by class</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {classPerformance.map((cls, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{cls.class}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{cls.average}%</span>
                    <Badge
                      variant={
                        cls.trend === "up"
                          ? "default"
                          : cls.trend === "down"
                          ? "destructive"
                          : "outline"
                      }
                    >
                      {cls.change > 0 ? "+" : ""}
                      {cls.change}%
                    </Badge>
                  </div>
                </div>
                <Progress value={cls.average} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Your recent actions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentActivity.map((activity, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 pb-3 border-b last:border-0"
                >
                  <div className="h-2 w-2 rounded-full bg-primary mt-2" />
                  <div className="flex-1">
                    <p className="text-sm">{activity.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {activity.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks for today</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <Button variant="outline" className="h-auto py-4 flex-col gap-2">
              <Calendar className="h-6 w-6" />
              <span>Mark Attendance</span>
            </Button>
            <Button variant="outline" className="h-auto py-4 flex-col gap-2">
              <ClipboardCheck className="h-6 w-6" />
              <span>Enter Grades</span>
            </Button>
            <Button variant="outline" className="h-auto py-4 flex-col gap-2">
              <BookOpen className="h-6 w-6" />
              <span>Create Assessment</span>
            </Button>
            <Button variant="outline" className="h-auto py-4 flex-col gap-2">
              <Users className="h-6 w-6" />
              <span>View Classes</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
