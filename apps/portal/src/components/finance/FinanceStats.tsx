import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { fetchFinanceSummaryStats } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Box } from "@mui/material";

export default function FinanceStats() {
  const { data: stats } = useQuery({
    queryKey: ["finance-stats"],
    queryFn: async () => {
      const data = await fetchFinanceSummaryStats();
      return {
        totalRevenue: data.totalRevenue,
        totalOutstanding: data.totalOutstanding,
        paidCount: data.paidCount,
        overdueCount: data.overdueCount,
      };
    },
  });

  const statCards = [
    {
      title: "Total Revenue",
      value: `$${stats?.totalRevenue.toLocaleString() || 0}`,
      icon: AttachMoneyIcon,
      color: "success.main",
    },
    {
      title: "Outstanding",
      value: `$${stats?.totalOutstanding.toLocaleString() || 0}`,
      icon: TrendingUpIcon,
      color: "warning.main",
    },
    {
      title: "Paid Invoices",
      value: stats?.paidCount || 0,
      icon: CheckCircleIcon,
      color: "success.main",
    },
    {
      title: "Overdue",
      value: stats?.overdueCount || 0,
      icon: ErrorIcon,
      color: "error.main",
    },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
              <Icon sx={{ height: 16, width: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
