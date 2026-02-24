import { useQuery } from "@tanstack/react-query";
import { fetchEnrollmentChartData } from "@/lib/api/analytics";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";

export default function EnrollmentChart() {
  const { data: enrollmentData } = useQuery({
    queryKey: ["enrollment-chart"],
    queryFn: async () => {
      const data = await fetchEnrollmentChartData();
      return data as Array<{ month: string; enrollments: number }>;
    },
  });

  if (!enrollmentData || enrollmentData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No enrollment data available
      </div>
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
