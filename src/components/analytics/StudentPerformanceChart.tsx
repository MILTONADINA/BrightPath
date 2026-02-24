import { useQuery } from "@tanstack/react-query";
import { fetchStudentPerformanceChartData } from "@/lib/api/analytics";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export default function StudentPerformanceChart() {
  const { data: performanceData } = useQuery({
    queryKey: ["performance-chart"],
    queryFn: async () => {
      const data = await fetchStudentPerformanceChartData();
      return data as Array<{ name: string; average: number }>;
    },
  });

  if (!performanceData || performanceData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No performance data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={performanceData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Bar
          dataKey="average"
          fill="hsl(var(--primary))"
          name="Average Score"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
