import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface GradeDistributionChartProps {
  data: Array<{
    range: string;
    count: number;
  }>;
}

export function GradeDistributionChart({ data }: GradeDistributionChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Grade Distribution</CardTitle>
        <CardDescription>Distribution of grades across score ranges</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider, #e0e0e0)" />
            <XAxis 
              dataKey="range" 
              sx={{ fontSize: '0.75rem' }}
            />
            <YAxis sx={{ fontSize: '0.75rem' }} />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: "hsl(var(--background))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)"
              }}
            />
            <Legend />
            <Bar 
              dataKey="count" 
              fill="hsl(var(--primary))" 
              name="Number of Students"
              radius={[8, 8, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
