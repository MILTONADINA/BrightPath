import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { fetchFinanceSummaryStats } from "@/lib/api/financial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function FinanceSummaryCards() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ["finance-summary"],
    queryFn: async () => {
      const stats = await fetchFinanceSummaryStats();
      return {
        totalRevenue: stats.totalRevenue,
        totalPending: stats.totalPending,
        paidCount: stats.paidCount,
        pendingCount: stats.pendingCount,
      };
    },
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "Total Revenue",
      value: `$${(summary?.totalRevenue || 0).toLocaleString()}`,
      icon: AttachMoneyIcon,
      description: "Collected this term",
    },
    {
      title: "Pending Amount",
      value: `$${(summary?.totalPending || 0).toLocaleString()}`,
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
    <div className="grid gap-4 sm:gap-4 md:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm sm:text-base font-medium">{card.title}</CardTitle>
            <card.icon className="h-5 w-5 sm:h-5 sm:w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold">{card.value}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">{card.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
