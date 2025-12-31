import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { getChartColor } from "@/lib/chart-colors";

export function UsageHistoryChart({ organizationId: _organizationId }: { organizationId: string }) {
  // Mock data - would come from actual usage snapshots
  const data = [
    { month: "Jan", students: 380, staff: 28, storage: 1.8 },
    { month: "Feb", students: 395, staff: 30, storage: 2.0 },
    { month: "Mar", students: 410, staff: 32, storage: 2.2 },
    { month: "Apr", students: 425, staff: 33, storage: 2.3 },
    { month: "May", students: 440, staff: 34, storage: 2.4 },
    { month: "Jun", students: 450, staff: 35, storage: 2.5 },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Trends</CardTitle>
        <CardDescription>Historical usage over the last 6 months</CardDescription>
      </CardHeader>

      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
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
              stroke={getChartColor('success')}
              strokeWidth={2}
              name="Storage (GB)"
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
