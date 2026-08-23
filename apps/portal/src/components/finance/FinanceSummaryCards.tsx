import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { fetchFinanceSummaryStats } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

export function FinanceSummaryCards() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ["finance-summary"],
    queryFn: async () => {
      const stats = await fetchFinanceSummaryStats();
      return {
        currency: stats.currency,
        totalRevenue: stats.totalRevenue,
        totalPending: stats.totalPending,
        paidCount: stats.paidCount,
        pendingCount: stats.pendingCount,
      };
    },
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 128 }} />
        ))}
      </Box>
    );
  }

  // INV-MONEY-001: the backend names the unit of these scalar aggregates;
  // dropping it here made the cards relabel every tenant as dollars.
  const currency = resolveNamedFeeCurrency(summary?.currency);
  const cards = [
    {
      title: "Total Revenue",
      value: formatFeeAggregate(summary?.totalRevenue ?? 0, currency),
      icon: AttachMoneyIcon,
      description: "Collected this term",
    },
    {
      title: "Pending Amount",
      value: formatFeeAggregate(summary?.totalPending ?? 0, currency),
      icon: TrendingUpIcon,
      description: "Outstanding fees",
    },
    {
      title: "Paid Invoices",
      value: summary?.paidCount || 0,
      icon: CheckCircleIcon,
      description: "Fully paid",
    },
    {
      title: "Pending Invoices",
      value: summary?.pendingCount || 0,
      icon: ErrorIcon,
      description: "Awaiting payment",
    },
  ];

  return (
    <Box sx={{ display: 'grid', gap: { sm: 2 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: { sm: '1rem' }, fontWeight: 500 }}>{card.title}</CardTitle>
            <card.icon sx={{ height: { sm: 20 }, width: { sm: 20 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>{card.value}</Box>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>{card.description}</Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
