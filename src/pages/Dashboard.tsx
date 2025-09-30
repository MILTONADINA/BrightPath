import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  BookOpen, 
  CreditCard, 
  TrendingUp,
  Calendar,
  Bell,
  BarChart3,
  FileText,
  GraduationCap,
  LogOut
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const Dashboard = () => {
  const navigate = useNavigate();

  const stats = [
    { label: "Total Students", value: "1,234", change: "+12%", icon: Users, color: "text-primary" },
    { label: "Active Courses", value: "45", change: "+3", icon: BookOpen, color: "text-accent" },
    { label: "Pending Fees", value: "KES 450K", change: "-8%", icon: CreditCard, color: "text-destructive" },
    { label: "Avg. Attendance", value: "94%", change: "+2%", icon: TrendingUp, color: "text-success" },
  ];

  const quickActions = [
    { label: "Add Student", icon: Users, action: () => console.log("Add student") },
    { label: "Record Grades", icon: FileText, action: () => console.log("Record grades") },
    { label: "Generate Report", icon: BarChart3, action: () => console.log("Generate report") },
    { label: "Schedule Class", icon: Calendar, action: () => console.log("Schedule class") },
  ];

  const recentActivity = [
    { action: "New enrollment", detail: "Sarah Mwangi joined Grade 8A", time: "5 min ago" },
    { action: "Fee payment", detail: "KES 15,000 received from John Ochieng", time: "15 min ago" },
    { action: "Grade submitted", detail: "Math exam grades for Form 4B", time: "1 hour ago" },
    { action: "Attendance marked", detail: "Morning session completed", time: "2 hours ago" },
  ];

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-lg">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-hero shadow-glow">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold">SchoolHub</h1>
              <p className="text-xs text-muted-foreground">Green Valley Academy</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive" />
            </Button>
            <Button variant="outline" onClick={() => navigate("/")}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto p-4 md:p-6">
        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold">Welcome back, Principal</h2>
          <p className="text-muted-foreground">Here's what's happening at your school today</p>
        </div>

        {/* Stats Grid */}
        <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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

        {/* Quick Actions */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common tasks for efficient management</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              {quickActions.map((action, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className="h-auto flex-col gap-2 p-4"
                  onClick={action.action}
                >
                  <action.icon className="h-6 w-6" />
                  <span className="text-sm">{action.label}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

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
                  className="flex items-start justify-between border-b pb-4 last:border-0 last:pb-0"
                >
                  <div>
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
        <div className="mt-8 rounded-lg border-2 border-dashed border-accent/50 bg-accent/10 p-6 text-center">
          <p className="text-sm font-medium text-accent">
            🎉 Demo Mode Active - This is a preview of SchoolHub's powerful features
          </p>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
