import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { getChartColor } from "@/lib/chart-colors";
import { useQuery } from "@tanstack/react-query";
import { fetchUsageHistory } from "@/lib/api/owner";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";

export function UsageHistoryChart({ organizationId }: { organizationId: string }) {
  const { data: historyData, isLoading } = useQuery({
    queryKey: ["usage-history", organizationId],
    queryFn: async () => {
      const data = await fetchUsageHistory(organizationId);

      return data.map((d) => ({
        month: formatDbDate(d.snapshot_date, "MMM"),
        students: d.active_students || 0,
        staff: d.active_staff || 0,
        storage: Number(((d.storage_used_mb || 0) / 1024).toFixed(2)),
      }));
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
        <CardContent sx={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Box sx={{ animation: 'spin 1s linear infinite', borderRadius: '50%', height: 32, width: 32, borderBottom: 2, borderColor: 'primary.main' }} />
        </CardContent>
      </Card>
    );
  }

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
