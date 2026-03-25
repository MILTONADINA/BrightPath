import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '300px', color: 'text.secondary' }}>
        No financial data available
      </Box>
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
