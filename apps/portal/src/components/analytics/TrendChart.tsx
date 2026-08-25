import React from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface TrendChartProps {
  title: string;
  description?: string;
  data: Array<{
    date?: string;
    month?: string;
    currency?: string;
    value: unknown;
  }>;
  dataKey?: string;
  xAxisKey?: string;
  color?: string;
  valueFormatter?: (value: unknown) => string;
}

export const TrendChart = React.memo(function TrendChart({
  title,
  description,
  data,
  dataKey = 'value',
  xAxisKey,
  color = 'hsl(var(--primary))',
  valueFormatter,
}: TrendChartProps) {
  const xKey = xAxisKey || (data?.[0]?.date ? 'date' : 'month');
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#9CA3AF" />
            <XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
            <YAxis
              tick={{ fontSize: 12 }}
              tickFormatter={(value) => valueFormatter ? valueFormatter(value) : String(value)}
            />
            <Tooltip
              formatter={(value) => valueFormatter ? valueFormatter(value) : value}
              contentStyle={{
                backgroundColor: 'hsl(var(--background))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 'var(--radius)',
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
