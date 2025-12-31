import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function FinanceStats() {
  const { data: stats } = useQuery({
    queryKey: ["finance-stats"],
    queryFn: async () => {
      const { data: invoices } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount, status");

      const totalRevenue = invoices?.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0) || 0;
      const totalOutstanding = invoices?.reduce(
        (sum, inv) => sum + (inv.total_amount - (inv.paid_amount || 0)),
        0
      ) || 0;
      const paidCount = invoices?.filter(inv => inv.status === "paid").length || 0;
      const overdueCount = invoices?.filter(inv => inv.status === "overdue").length || 0;

      return {
        totalRevenue,
        totalOutstanding,
        paidCount,
        overdueCount,
      };
    },
  });

  const statCards = [
    {
      title: "Total Revenue",
      value: `$${stats?.totalRevenue.toLocaleString() || 0}`,
      icon: AttachMoneyIcon,
      color: "text-green-500",
    },
    {
      title: "Outstanding",
      value: `$${stats?.totalOutstanding.toLocaleString() || 0}`,
      icon: TrendingUpIcon,
      color: "text-orange-500",
    },
    {
      title: "Paid Invoices",
      value: stats?.paidCount || 0,
      icon: CheckCircleIcon,
      color: "text-green-500",
    },
    {
      title: "Overdue",
      value: stats?.overdueCount || 0,
      icon: ErrorIcon,
      color: "text-red-500",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
