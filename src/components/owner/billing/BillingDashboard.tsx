import { Card, CardContent } from "@/components/ui/card";
import { DollarSign, FileText, AlertCircle, TrendingUp } from "lucide-react";
import { useBillingDashboard } from "@/hooks/useBillingDashboard";
import { InvoiceStatusTracker } from "./InvoiceStatusTracker";
import { QuickActionsCard } from "./QuickActionsCard";
import { BillingNotifications } from "./BillingNotifications";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";

export function BillingDashboard() {
  const { stats, isLoading } = useBillingDashboard();
  const { invoices } = useSubscriptionBilling();

  if (isLoading) {
    return <div className="p-8 text-center">Loading dashboard...</div>;
  }

  const metrics = [
    {
      label: "Total Revenue",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(stats?.totalRevenue || 0),
      icon: DollarSign,
      color: "text-green-600",
      bgColor: "bg-green-100",
    },
    {
      label: "This Month",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(stats?.thisMonthRevenue || 0),
      icon: TrendingUp,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
    },
    {
      label: "Pending Amount",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(stats?.pendingAmount || 0),
      icon: FileText,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
    },
    {
      label: "Overdue Invoices",
      value: stats?.overdueInvoices || 0,
      icon: AlertCircle,
      color: "text-red-600",
      bgColor: "bg-red-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-4">
        {metrics.map((metric, i) => {
          const Icon = metric.icon;
          return (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">
                      {metric.label}
                    </p>
                    <p className="text-2xl font-bold">{metric.value}</p>
                  </div>
                  <div className={`p-3 rounded-lg ${metric.bgColor}`}>
                    <Icon className={`h-6 w-6 ${metric.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Dashboard Content */}
      <div className="grid grid-cols-2 gap-6">
        <InvoiceStatusTracker invoices={(invoices as any) || []} />
        <QuickActionsCard />
      </div>

      <BillingNotifications />
    </div>
  );
}
