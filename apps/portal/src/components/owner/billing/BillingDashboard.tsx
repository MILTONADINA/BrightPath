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
import { BillingNotification } from "@/types/common";
import { Box } from "@mui/material";
import { useNavigate } from "react-router-dom";

const formatKes = (value: number) =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(value);

export function BillingDashboard() {
  const { stats, isLoading } = useBillingDashboard();
  const { invoices } = useSubscriptionBilling();
  const navigate = useNavigate();

  if (isLoading) {
    return <Box sx={{ p: { xs: 4, sm: 3 }, textAlign: 'center', fontSize: { xs: '1.25rem', sm: '1rem' } }}>Loading dashboard...</Box>;
  }

  const notifications: BillingNotification[] = [];

  if (stats?.overdueInvoices && stats.overdueInvoices > 0) {
    notifications.push({
      id: "overdue",
      type: "overdue",
      title: `${stats.overdueInvoices} invoice${stats.overdueInvoices === 1 ? "" : "s"} overdue`,
      message: `${formatKes(Number(stats.pendingAmount || 0))} outstanding requires immediate action`,
      timestamp: new Date(),
      priority: "high",
    });
  }

  (invoices || [])
    .filter((inv) => inv.status === "paid")
    .sort((a, b) => new Date(b.paid_date || 0).getTime() - new Date(a.paid_date || 0).getTime())
    .slice(0, 5)
    .forEach((inv) => {
      notifications.push({
        id: `payment-${inv.id}`,
        type: "payment",
        title: "Payment received",
        message: `${formatKes(Number(inv.amount || 0))} received${inv.tenant_name ? ` from ${inv.tenant_name}` : ""}`,
        timestamp: inv.paid_date ? new Date(inv.paid_date) : new Date(inv.due_date),
        priority: "low",
      });
    });

  const metrics = [
    {
      label: "Total Revenue",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(Number(stats?.totalRevenue || 0)),
      icon: AttachMoneyIcon,
      color: "success.main",
      bgColor: "success.light",
    },
    {
      label: "This Month",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(Number(stats?.thisMonthRevenue || 0)),
      icon: TrendingUpIcon,
      color: "primary.main",
      bgColor: "primary.light",
    },
    {
      label: "Pending Amount",
      value: new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(Number(stats?.pendingAmount || 0)),
      icon: DescriptionIcon,
      color: "warning.main",
      bgColor: "warning.light",
    },
    {
      label: "Overdue Invoices",
      value: stats?.overdueInvoices || 0,
      icon: ErrorIcon,
      color: "error.main",
      bgColor: "error.light",
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2 } }}>
      {/* Key Metrics */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: { xs: 2, sm: 1.5 } }}>
        {metrics.map((metric, i) => {
          const Icon = metric.icon;
          return (
            <Card key={i}>
              <CardContent sx={{ p: { xs: 3, sm: 2 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', mb: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {metric.label}
                    </Box>
                    <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{metric.value}</Box>
                  </Box>
                  <Box sx={{ p: { xs: 2, sm: 1.5 }, borderRadius: 2, bgcolor: metric.bgColor, flexShrink: 0, ml: 1 }}>
                    <Icon sx={{ height: { xs: 32, sm: 24 }, width: { xs: 32, sm: 24 }, color: metric.color }} />
                  </Box>
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      {/* Main Dashboard Content */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' }, gap: { xs: 3, sm: 2 } }}>
        <InvoiceStatusTracker invoices={(invoices || []).map(inv => ({
          ...inv,
          paid_amount: inv.paid_amount ?? 0
        }))} />
        <QuickActionsCard />
      </Box>

      <BillingNotifications
        notifications={notifications}
        onEmailAll={() => navigate("/finance/reminders")}
        onView={(notification) => {
          if (notification.type === "payment" && notification.id.startsWith("payment-")) {
            navigate(`/invoice/${notification.id.slice("payment-".length)}`);
          } else {
            navigate("/finance/invoices");
          }
        }}
      />
    </Box>
  );
}
