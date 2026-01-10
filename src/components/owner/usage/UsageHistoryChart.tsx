import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { getChartColor } from "@/lib/chart-colors";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function UsageHistoryChart({ organizationId }: { organizationId: string }) {
  const { data: historyData, isLoading } = useQuery({
    queryKey: ["usage-history", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usage_snapshots_daily")
        .select("snapshot_date, active_students, active_staff, storage_used_mb")
        .eq("tenant_id", organizationId)
        .order("snapshot_date", { ascending: true })
        .limit(6);

      if (error) throw error;

      return data?.map((d) => ({
        month: new Date(d.snapshot_date).toLocaleDateString("en-US", { month: "short" }),
        students: d.active_students || 0,
        staff: d.active_staff || 0,
        storage: Number(((d.storage_used_mb || 0) / 1024).toFixed(2)),
      })) || [];
    },
    enabled: !!organizationId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usage Trends</CardTitle>
          <CardDescription>Historical usage over the last 6 months</CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </CardContent>
      </Card>
    );
  }

  // Fallback if no data yet (empty chart is better than mock data in production)
  const chartData = historyData?.length ? historyData : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Trends</CardTitle>
        <CardDescription>Historical usage over the last 6 months</CardDescription>
      </CardHeader>

      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis yAxisId="left" />
            <YAxis yAxisId="right" orientation="right" />
            <Tooltip />
            <Legend />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="students"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              name="Students"
            />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="staff"
              stroke="hsl(var(--secondary))"
              strokeWidth={2}
              name="Staff"
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="storage"
              stroke={getChartColor("success")}
              strokeWidth={2}
              name="Storage (GB)"
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
