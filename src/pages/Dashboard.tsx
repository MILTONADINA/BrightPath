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
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client.ts";

const Dashboard = () => {
  const { profile, user, hasRole, isLoading: authLoading } = useAuth();
  const { data: dashboardStats, isLoading } = useDashboardStats();
  const { data: overview } = useDashboardOverview();
  const navigate = useNavigate();
  // Owners should not see tenant dashboard; redirect to owner console
  useEffect(() => {
    if (authLoading) return;
    if (hasRole('owner')) {
      navigate('/owner/console', { replace: true });
    }
  }, [authLoading, hasRole, navigate]);
  const [schoolName, setSchoolName] = useState<string>("");

  // Enable real-time notifications
  useRealtimeNotifications(user?.id);

  // Fetch school/institution name
  useEffect(() => {
    const fetchSchoolName = async () => {
      if (!profile?.tenant_id) return;

      const { data } = await supabase
        .from("tenants")
        .select("name")
        .eq("id", profile.tenant_id)
        .single();

      if (data?.name) {
        setSchoolName(data.name);
      }
    };

    fetchSchoolName();
  }, [profile?.tenant_id]);

  const stats = [
    {
      label: "Total Students",
      value: isLoading ? "..." : dashboardStats?.totalStudents.toString() || "0",
      change: "+12%",
      icon: Users,
      color: "text-primary",
      onClick: () => navigate("/students")
    },
    {
      label: "Active Courses",
      value: isLoading ? "..." : dashboardStats?.activeCourses.toString() || "0",
      change: "+3",
      icon: BookOpen,
      color: "text-accent",
      onClick: () => navigate("/academic-setup")
    },
    {
      label: "Pending Fees",
      value: isLoading ? "..." : `KES ${(dashboardStats?.pendingFees || 0).toLocaleString()}`,
      change: "-8%",
      icon: DollarSign,
      color: "text-destructive",
      onClick: () => navigate("/fees")
    },
    {
      label: "Avg. Attendance",
      value: isLoading ? "..." : `${dashboardStats?.attendancePercentage || 0}%`,
      change: "+2%",
      icon: TrendingUp,
      color: "text-success",
      onClick: () => navigate("/attendance")
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-6">
        {/* Welcome Section */}
        <div className="animate-fade-in">
          <h1 className="text-4xl sm:text-3xl md:text-4xl lg:text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="text-lg sm:text-base md:text-lg lg:text-xl text-muted-foreground mt-3 sm:mt-2">
            {schoolName ? `Here's what's happening at ${schoolName} today` : "Here's what's happening at your school today"}
          </p>
        </div>

        {/* Stats Grid with Staggered Animation */}
        <section aria-labelledby="stats-heading">
          <h2 id="stats-heading" className="sr-only">Statistics Overview</h2>
          <div className="grid gap-6 sm:gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat, index) => (
              <Card
                key={index}
                className="group transition-all duration-300 hover:shadow-lg hover:-translate-y-1 animate-fade-in cursor-pointer touch-manipulation"
                style={{ animationDelay: `${index * 100}ms` }}
                onClick={stat.onClick}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-4 sm:pb-3 md:pb-2">
                  <CardTitle className="text-base sm:text-sm md:text-base font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                  {stat.label}
                </CardTitle>
                <div className="h-14 w-14 sm:h-12 sm:w-12 md:h-10 md:w-10 min-h-[56px] sm:min-h-[48px] md:min-h-[40px] min-w-[56px] sm:min-w-[48px] md:min-w-[40px] rounded-lg bg-primary/10 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/20">
                  <stat.icon className={`h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 ${stat.color} transition-transform duration-300 group-hover:scale-110`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl sm:text-2xl md:text-3xl font-bold transition-colors">{stat.value}</div>
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground mt-3 sm:mt-2 flex items-center gap-1 flex-wrap">
                  <span className={cn(
                    "font-medium inline-flex items-center gap-0.5",
                    stat.change.startsWith("+") ? "text-success" : stat.change.startsWith("-") ? "text-destructive" : ""
                  )}>
                    <span className="text-base sm:text-sm leading-none">
                      {stat.change.startsWith("+") ? "↑" : stat.change.startsWith("-") ? "↓" : ""}
                    </span>
                    {stat.change}
                  </span>
                  <span>from last month</span>
                </p>
              </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="dashboard-actions-heading">
          <h2 id="dashboard-actions-heading" className="sr-only">Dashboard Actions and Information</h2>
          <div className="grid gap-6 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {/* Quick Actions */}
            <div className="md:col-span-2 lg:col-span-2 animate-slide-up" style={{ animationDelay: "400ms" }}>
              <QuickActions />
            </div>

          {/* Upcoming Events */}
          <div className="md:col-span-2 lg:col-span-1 animate-slide-up" style={{ animationDelay: "500ms" }}>
            <UpcomingEventsCard />
          </div>

          {/* Alerts */}
          <div className="md:col-span-2 lg:col-span-2 animate-slide-up" style={{ animationDelay: "600ms" }}>
            <AlertsWidget />
          </div>

          {/* Recent Activity */}
          <div className="md:col-span-2 lg:col-span-1 animate-slide-up" style={{ animationDelay: "700ms" }}>
            <RecentActivityCard />
          </div>
        </div>
        </section>
    </div>
  );
};

export default Dashboard;
