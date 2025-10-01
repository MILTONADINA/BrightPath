import { QuickStats } from "@/components/shared/QuickStats";
import { useDashboardStats } from "@/hooks/useDashboardStats";
import { Users, BookOpen, DollarSign, TrendingUp } from "lucide-react";

export function StatsOverview() {
  const { data: dashboardStats, isLoading } = useDashboardStats();

  const stats = [
    {
      label: "Total Students",
      value: dashboardStats?.totalStudents || 0,
      icon: Users,
      trend: { value: 12, isPositive: true },
    },
    {
      label: "Active Courses",
      value: dashboardStats?.activeCourses || 0,
      icon: BookOpen,
      trend: { value: 3, isPositive: true },
    },
    {
      label: "Pending Fees",
      value: `KES ${(dashboardStats?.pendingFees || 0).toLocaleString()}`,
      icon: DollarSign,
      trend: { value: 8, isPositive: false },
    },
    {
      label: "Avg. Attendance",
      value: `${dashboardStats?.attendancePercentage || 0}%`,
      icon: TrendingUp,
      trend: { value: 2, isPositive: true },
    },
  ];

  return <QuickStats stats={stats} isLoading={isLoading} />;
}