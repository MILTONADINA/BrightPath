import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { fetchFinancialChartData } from "@/lib/api/analytics";
import { ErrorState } from "@/components/shared/ErrorState";
import { toFinancialChartPoints } from "./financial-chart-points";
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

export default function FinancialChart() {
  const { data: financialData, error, refetch } = useQuery({
    queryKey: ["financial-chart"],
    queryFn: async () => {
      const data = await fetchFinancialChartData();
      return toFinancialChartPoints(data);
    },
  });

  if (error) {
    return <ErrorState error={error} title="Financial data unavailable" retry={() => void refetch()} />;
  }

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
          dataKey="chartInvoiced"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          name="Invoiced"
        />
        <Line
          type="monotone"
          dataKey="chartCollected"
          stroke="hsl(var(--success))"
          strokeWidth={2}
          name="Collected"
        />
        <Line
          type="monotone"
          dataKey="chartOutstanding"
          stroke="hsl(var(--warning))"
          strokeWidth={2}
          name="Outstanding"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
