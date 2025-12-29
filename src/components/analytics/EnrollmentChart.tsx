import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
      const { data: enrollments } = await supabase
        .from("student_enrollments")
        .select("created_at")
        .order("created_at")
        .limit(100);

      // Group by month
      const monthlyEnrollments: Record<string, number> = {};

      enrollments?.forEach((enrollment) => {
        const month = format(
          new Date(enrollment.created_at ?? new Date()),
          "MMM yyyy"
        );
        monthlyEnrollments[month] = (monthlyEnrollments[month] || 0) + 1;
      });

      // Calculate cumulative
      let cumulative = 0;
      return Object.entries(monthlyEnrollments).map(([month, count]) => {
        cumulative += count;
        return {
          month,
          enrollments: cumulative,
        };
      });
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
