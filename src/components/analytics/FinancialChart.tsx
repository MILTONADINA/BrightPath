import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
      const { data: payments } = await supabase
        .from("payments")
        .select("amount, created_at")
        .order("created_at")
        .limit(100);

      // Group by month
      const monthlyRevenue: Record<string, number> = {};

      payments?.forEach((payment) => {
        const month = format(
          new Date(payment.created_at ?? new Date()),
          "MMM yyyy"
        );
        monthlyRevenue[month] = (monthlyRevenue[month] || 0) + payment.amount;
      });

      return Object.entries(monthlyRevenue).map(([month, revenue]) => ({
        month,
        revenue: Math.round(revenue),
      }));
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
