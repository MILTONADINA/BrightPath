import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
      const { data: grades } = await supabase
        .from("grades")
        .select(
          `
          score,
          assessments (
            courses (name)
          )
        `
        )
        .limit(100);

      // Group by course and calculate average
      const courseAverages: Record<string, { total: number; count: number }> =
        {};

      grades?.forEach((grade) => {
        const courseName = grade.assessments?.courses?.name || "Unknown";
        if (!courseAverages[courseName]) {
          courseAverages[courseName] = { total: 0, count: 0 };
        }
        courseAverages[courseName].total += grade.score ?? 0;
        courseAverages[courseName].count += 1;
      });

      return Object.entries(courseAverages).map(([name, data]) => ({
        name,
        average: Math.round(data.total / data.count),
      }));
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
