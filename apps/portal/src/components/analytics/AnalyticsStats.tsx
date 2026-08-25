import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { backendApi } from "@/lib/backend-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from '@/lib/utils';

interface DashboardStats {
  totalStudents: number;
  activeStudents?: number;
  totalStaff?: number;
  totalClasses?: number;
  attendanceRate: number;
  collectionRate?: number;
  passRate: number;
  revenue: number;
  currency?: string;
  pendingInvites?: number;
}

export default function AnalyticsStats() {
  const { data: stats, error } = useQuery({
    queryKey: ["analytics-stats"],
    queryFn: async () => {
      // Use backend API for analytics stats
      const response = await backendApi.get<DashboardStats>(
        "/analytics/dashboard/stats",
      );
      // An empty body is a failed measurement, not a school with zero students,
      // zero revenue and a 0% attendance rate. Surface it as an error.
      if (!response.data) {
        throw new Error("Analytics statistics unavailable");
      }
      return response.data;
    },
  });

  if (error) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2, borderRadius: 1, border: 1, borderColor: 'error.light', color: 'error.main' }}>
        <ErrorIcon sx={{ height: 20, width: 20 }} />
        <Box component="p" sx={{ fontSize: '0.875rem' }}>
          Statistics unavailable — we couldn&apos;t load analytics for this school. Please retry.
        </Box>
      </Box>
    );
  }

  const statCards = [
    {
      title: "Total Students",
      value: stats?.totalStudents ?? 0,
      icon: PeopleIcon,
      color: "primary.main",
    },
    {
      title: "Pass Rate",
      value: `${stats?.passRate ?? 0}%`,
      icon: SchoolIcon,
      color: "success.main",
    },
    {
      title: "Revenue",
      value: stats?.currency ? formatCurrency(stats.revenue ?? 0, stats.currency) : 'Revenue unavailable',
      icon: AttachMoneyIcon,
      color: "warning.main",
    },
    {
      title: "Attendance Rate",
      value: `${stats?.attendanceRate ?? 0}%`,
      icon: TrendingUpIcon,
      color: "secondary.main",
    },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
              <Icon sx={{ height: 16, width: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
