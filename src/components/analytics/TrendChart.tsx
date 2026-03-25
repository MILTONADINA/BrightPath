import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface TrendChartProps {
  title: string;
  description?: string;
  data: Array<{
    date?: string;
    month?: string;
    value: number;
  }>;
  dataKey?: string;
  xAxisKey?: string;
  color?: string;
}

export const TrendChart = React.memo(function TrendChart({
  title, 
  description, 
  data, 
  dataKey = "value",
  xAxisKey,
  color = "hsl(var(--primary))"
}: TrendChartProps) {
  const xKey = xAxisKey || (data?.[0]?.date ? "date" : "month");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis 
              dataKey={xKey}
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
            <Line 
              type="monotone" 
              dataKey={dataKey} 
              stroke={color}
              strokeWidth={2}
              dot={{ fill: color, r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
});
