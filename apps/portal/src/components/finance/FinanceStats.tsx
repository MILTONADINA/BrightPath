import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { fetchFinanceSummaryStats } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Box, Button } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

export default function FinanceStats() {
  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ["finance-stats"],
    queryFn: async () => {
      const data = await fetchFinanceSummaryStats();
      return {
        currency: data.currency,
        totalRevenue: data.totalRevenue,
        totalOutstanding: data.totalOutstanding,
        paidCount: data.paidCount,
        overdueCount: data.overdueCount,
      };
    },
  });

  if (isLoading) {
    return <Box role="status">Loading finance statistics…</Box>;
  }

  if (isError || !stats) {
    return (
      <Box role="alert" sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Box component="span">Finance statistics could not be loaded.</Box>
        <Button onClick={() => void refetch()} variant="outlined">
          Retry finance statistics
        </Button>
      </Box>
    );
  }

  // INV-MONEY-001: finance scalars carry the backend-resolved tenant currency;
  // a literal dollar prefix changes their meaning for non-USD tenants.
  const currency = resolveNamedFeeCurrency(stats.currency);
  const statCards = [
    {
      title: "Total Revenue",
      value: formatFeeAggregate(stats.totalRevenue, currency),
      icon: AttachMoneyIcon,
      color: "success.main",
    },
    {
      title: "Outstanding",
      value: formatFeeAggregate(stats.totalOutstanding, currency),
      icon: TrendingUpIcon,
      color: "warning.main",
    },
    {
      title: "Paid Invoices",
      value: stats.paidCount,
      icon: CheckCircleIcon,
      color: "success.main",
    },
    {
      title: "Overdue",
      value: stats.overdueCount,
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
