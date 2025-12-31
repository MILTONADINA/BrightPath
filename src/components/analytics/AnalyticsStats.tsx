import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { backendApi } from "@/lib/backend-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AnalyticsStats() {
  const { data: stats } = useQuery({
    queryKey: ["analytics-stats"],
    queryFn: async () => {
      // Use backend API for analytics stats
      const response = await backendApi.get("/analytics/dashboard-stats");
      return response.data || {
        totalStudents: 0,
        passRate: "0.0",
        revenue: 0,
        attendanceRate: "85.0",
      };
    },
  });

  const statCards = [
    {
      title: "Total Students",
      value: stats?.totalStudents || 0,
      icon: PeopleIcon,
      color: "text-blue-500",
    },
    {
      title: "Pass Rate",
      value: `${stats?.passRate || 0}%`,
      icon: SchoolIcon,
      color: "text-green-500",
    },
    {
      title: "Revenue",
      value: `$${stats?.revenue.toLocaleString() || 0}`,
      icon: AttachMoneyIcon,
      color: "text-yellow-500",
    },
    {
      title: "Attendance Rate",
      value: `${stats?.attendanceRate || 0}%`,
      icon: TrendingUpIcon,
      color: "text-purple-500",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
