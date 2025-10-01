import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboardStats } from "@/hooks/useDashboardStats";
import { useDashboardOverview } from "@/hooks/useDashboardData";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { AlertsWidget } from "@/components/dashboard/AlertsWidget";
import { UpcomingEventsCard } from "@/components/dashboard/UpcomingEventsCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { QuickStats } from "@/components/shared/QuickStats";
import { useRealtimeNotifications } from "@/hooks/useRealtimeNotifications";
import { useAuth } from "@/contexts/AuthContext";
import { Users, BookOpen, DollarSign, TrendingUp, Calendar } from "lucide-react";

const Dashboard = () => {
  const { profile, user } = useAuth();
  const { data: dashboardStats, isLoading } = useDashboardStats();
  const { data: overview } = useDashboardOverview();
  
  // Enable real-time notifications
  useRealtimeNotifications(user?.id);

  const stats = [
    { 
      label: "Total Students", 
      value: isLoading ? "..." : dashboardStats?.totalStudents.toString() || "0", 
      change: "+12%", 
      icon: Users, 
      color: "text-primary" 
    },
    { 
      label: "Active Courses", 
      value: isLoading ? "..." : dashboardStats?.activeCourses.toString() || "0", 
      change: "+3", 
      icon: BookOpen, 
      color: "text-accent" 
    },
    { 
      label: "Pending Fees", 
      value: isLoading ? "..." : `KES ${(dashboardStats?.pendingFees || 0).toLocaleString()}`, 
      change: "-8%", 
      icon: DollarSign, 
      color: "text-destructive" 
    },
    { 
      label: "Avg. Attendance", 
      value: isLoading ? "..." : `${dashboardStats?.attendancePercentage || 0}%`, 
      change: "+2%", 
      icon: TrendingUp, 
      color: "text-success" 
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Welcome Section */}
        <div>
          <h1 className="text-3xl font-bold">Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
          <p className="text-muted-foreground">Here's what's happening at your school today</p>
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

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Quick Actions */}
          <div className="lg:col-span-2">
            <QuickActions />
          </div>

          {/* Upcoming Events */}
          <div>
            <UpcomingEventsCard />
          </div>

          {/* Alerts */}
          <div className="lg:col-span-2">
            <AlertsWidget />
          </div>

          {/* Recent Activity */}
          <div>
            <RecentActivityCard />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
