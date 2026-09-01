import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { fetchEnrollmentChartData } from "@/lib/api/analytics";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function EnrollmentChart() {
  const { data: enrollmentData, error, refetch } = useQuery({
    queryKey: ["enrollment-chart"],
    queryFn: async () => {
      const data = await fetchEnrollmentChartData();
      return data as Array<{ month: string; enrollments: number }>;
    },
  });

  if (error) {
    return <ErrorState error={error} title="Enrollment data unavailable" retry={() => void refetch()} />;
  }

  if (!enrollmentData || enrollmentData.length === 0) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '300px', color: 'text.secondary' }}>
        No enrollment data available
      </Box>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={enrollmentData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis />
        <Tooltip />
        <Area
          type="monotone"
          dataKey="enrollments"
          stroke="hsl(var(--primary))"
          fill="hsl(var(--primary) / 0.2)"
          name="Total Enrollments"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
