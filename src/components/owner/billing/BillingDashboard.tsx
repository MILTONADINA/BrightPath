import { Card, CardContent } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useBillingDashboard } from "@/hooks/useBillingDashboard";
import { InvoiceStatusTracker } from "./InvoiceStatusTracker";
import { QuickActionsCard } from "./QuickActionsCard";
import { BillingNotifications } from "./BillingNotifications";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";

export function BillingDashboard() {
  const { stats, isLoading } = useBillingDashboard();
  const { invoices } = useSubscriptionBilling();

  if (isLoading) {
    return <div className="p-8 sm:p-6 text-center text-xl sm:text-base">Loading dashboard...</div>;
  }

  const metrics = [
    {
      label: "Total Revenue",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(Number(stats?.totalRevenue || 0)),
      icon: AttachMoneyIcon,
      color: "text-green-600",
      bgColor: "bg-green-100",
    },
    {
      label: "This Month",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(Number(stats?.thisMonthRevenue || 0)),
      icon: TrendingUpIcon,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
    },
    {
      label: "Pending Amount",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(Number(stats?.pendingAmount || 0)),
      icon: DescriptionIcon,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
    },
    {
      label: "Overdue Invoices",
      value: stats?.overdueInvoices || 0,
      icon: ErrorIcon,
      color: "text-red-600",
      bgColor: "bg-red-100",
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-4">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-3">
        {metrics.map((metric, i) => {
          const Icon = metric.icon;
          return (
            <Card key={i}>
              <CardContent className="p-6 sm:p-4">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-base sm:text-sm text-muted-foreground mb-1 truncate">
                      {metric.label}
                    </p>
                    <p className="text-3xl sm:text-2xl font-bold truncate">{metric.value}</p>
                  </div>
                  <div className={`p-4 sm:p-3 rounded-lg ${metric.bgColor} shrink-0 ml-2`}>
                    <Icon className={`h-8 w-8 sm:h-6 sm:w-6 ${metric.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Dashboard Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-4">
        <InvoiceStatusTracker invoices={(invoices || []).map(inv => ({
          ...inv,
          paid_amount: inv.paid_amount ?? 0
        }))} />
        <QuickActionsCard />
      </div>

      <BillingNotifications />
    </div>
  );
}
