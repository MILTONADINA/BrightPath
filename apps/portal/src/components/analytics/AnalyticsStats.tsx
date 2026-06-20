import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { backendApi } from "@/lib/backend-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DashboardStats {
  totalStudents: number;
  activeStudents?: number;
  totalStaff?: number;
  totalClasses?: number;
  attendanceRate: number;
  collectionRate?: number;
  passRate: number;
  revenue: number;
  pendingInvites?: number;
}

export default function AnalyticsStats() {
  const { data: stats } = useQuery({
    queryKey: ["analytics-stats"],
    queryFn: async () => {
      // Use backend API for analytics stats
      const response = await backendApi.get<DashboardStats>(
        "/analytics/dashboard/stats",
      );
      return response.data ?? {
        totalStudents: 0,
        passRate: 0,
        revenue: 0,
        attendanceRate: 0,
      };
    },
  });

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
      value: `$${(stats?.revenue ?? 0).toLocaleString()}`,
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
