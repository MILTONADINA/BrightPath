import { QuickStats } from "@/components/shared/QuickStats";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useDashboardStats } from "@/hooks/useDashboardStats";
import { ErrorState } from "@/components/shared/ErrorState";

export function StatsOverview() {
  const { data: dashboardStats, isLoading, error, refetch } = useDashboardStats();

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Dashboard statistics unavailable"
        message="We couldn't verify the latest school statistics."
        retry={() => void refetch()}
      />
    );
  }

  const stats = [
    {
      label: "Total Students",
      value: dashboardStats?.totalStudents || 0,
      icon: PeopleIcon,
      trend: { value: 12, isPositive: true },
    },
    {
      label: "Active Courses",
      value: dashboardStats?.activeCourses || 0,
      icon: MenuBookIcon,
      trend: { value: 3, isPositive: true },
    },
    {
      label: "Collection Rate",
      value: `${dashboardStats?.collectionRate ?? 0}%`,
      icon: AttachMoneyIcon,
      trend: { value: 8, isPositive: false },
    },
    {
      label: "Avg. Attendance",
      value: `${dashboardStats?.attendancePercentage || 0}%`,
      icon: TrendingUpIcon,
      trend: { value: 2, isPositive: true },
    },
  ];

  return <QuickStats stats={stats} isLoading={isLoading} />;
}
