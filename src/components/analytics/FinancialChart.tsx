import { useQuery } from "@tanstack/react-query";
import { fetchFinancialChartData } from "@/lib/api/analytics";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";

export default function FinancialChart() {
  const { data: financialData } = useQuery({
    queryKey: ["financial-chart"],
    queryFn: async () => {
      const data = await fetchFinancialChartData();
      return data as Array<{ month: string; revenue: number }>;
    },
  });

  if (!financialData || financialData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No financial data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={financialData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Line
          type="monotone"
          dataKey="revenue"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          name="Revenue ($)"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
