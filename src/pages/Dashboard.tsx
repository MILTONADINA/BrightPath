import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  BookOpen, 
  CreditCard, 
  TrendingUp,
  Calendar,
  FileText,
  BarChart3,
  Clock
} from "lucide-react";

const Dashboard = () => {
  const stats = [
    { label: "Total Students", value: "1,234", change: "+12%", icon: Users, color: "text-primary" },
    { label: "Active Courses", value: "45", change: "+3", icon: BookOpen, color: "text-accent" },
    { label: "Pending Fees", value: "KES 450K", change: "-8%", icon: CreditCard, color: "text-destructive" },
    { label: "Avg. Attendance", value: "94%", change: "+2%", icon: TrendingUp, color: "text-success" },
  ];

  const quickActions = [
    { label: "Add Student", icon: Users, action: "/students" },
    { label: "Record Grades", icon: FileText, action: "/grades" },
    { label: "Generate Report", icon: BarChart3, action: "/analytics" },
    { label: "View Timetable", icon: Calendar, action: "/timetable" },
  ];

  const recentActivity = [
    { action: "New enrollment", detail: "Sarah Mwangi joined Grade 8A", time: "5 min ago", icon: Users },
    { action: "Fee payment", detail: "KES 15,000 received from John Ochieng", time: "15 min ago", icon: CreditCard },
    { action: "Grade submitted", detail: "Math exam grades for Form 4B", time: "1 hour ago", icon: FileText },
    { action: "Attendance marked", detail: "Morning session completed", time: "2 hours ago", icon: Clock },
  ];

  const upcomingEvents = [
    { title: "Parent-Teacher Meeting", date: "Feb 10, 2025", time: "2:00 PM" },
    { title: "Mid-Term Exams Begin", date: "Feb 15, 2025", time: "8:00 AM" },
    { title: "Sports Day", date: "Feb 20, 2025", time: "9:00 AM" },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Welcome Section */}
        <div>
          <h1 className="text-3xl font-bold">Welcome back, Principal</h1>
          <p className="text-muted-foreground">Here's what's happening at Green Valley Academy today</p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <Card key={index} className="transition-all hover:shadow-md hover:-translate-y-0.5">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  <span className={stat.change.startsWith("+") ? "text-success" : stat.change.startsWith("-") ? "text-destructive" : ""}>
                    {stat.change}
                  </span>{" "}
                  from last month
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common tasks for efficient management</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2">
                {quickActions.map((action, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    className="h-auto flex-col gap-2 p-4"
                    onClick={() => window.location.href = action.action}
                  >
                    <action.icon className="h-6 w-6" />
                    <span className="text-sm">{action.label}</span>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Events */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Events</CardTitle>
              <CardDescription>Important dates and schedules</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {upcomingEvents.map((event, index) => (
                  <div key={index} className="flex items-start gap-3 border-b pb-3 last:border-0 last:pb-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <Calendar className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{event.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {event.date} at {event.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest updates from your school</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((item, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 border-b pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{item.action}</p>
                    <p className="text-sm text-muted-foreground">{item.detail}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">{item.time}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Demo Banner */}
        <div className="rounded-lg border-2 border-dashed border-accent/50 bg-accent/10 p-6 text-center">
          <p className="text-sm font-medium text-accent">
            🎉 Demo Mode Active - Explore SchoolHub's powerful features
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
