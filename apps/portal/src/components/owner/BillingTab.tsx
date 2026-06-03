import { Button } from "@/components/ui/button";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DownloadIcon from "@mui/icons-material/Download";
import FileCopyIcon from "@mui/icons-material/FileCopy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { Box } from "@mui/material";
import { BillingAnalyticsCard } from "./billing/BillingAnalyticsCard";
import { InvoiceListCard } from "./billing/InvoiceListCard";
import { GenerateInvoiceDialog } from "./billing/GenerateInvoiceDialog";
import { PaymentHistoryCard } from "./billing/PaymentHistoryCard";
import { BillingHistoryCard } from "./billing/BillingHistoryCard";
import { DunningManagementCard } from "./billing/DunningManagementCard";
import { RevenueReportCard } from "./billing/RevenueReportCard";
import { RevenueForecastCard } from "./billing/RevenueForecastCard";
import { ChurnAnalyticsCard } from "./billing/ChurnAnalyticsCard";
import { AutomationSettingsCard } from "./billing/AutomationSettingsCard";
import { EmailTemplateManager } from "./billing/EmailTemplateManager";
import { PaymentMethodsCard } from "./billing/PaymentMethodsCard";
import { TaxConfigurationCard } from "./billing/TaxConfigurationCard";
import { DiscountManagementCard } from "./billing/DiscountManagementCard";
import { NotificationPreferencesCard } from "./billing/NotificationPreferencesCard";
import { useQuery } from "@tanstack/react-query";
import { fetchAllPlanInstances } from "@/lib/api/owner";
import { BulkInvoiceGenerationDialog } from "./billing/BulkInvoiceGenerationDialog";
import { useBillingExport } from "@/hooks/useBillingExport";
import { BillingHistoryItem, Payment, PlanInstance } from "@/types/common";

export function BillingTab() {
  const { invoices, payments, billingHistory, isLoading } = useSubscriptionBilling();
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [selectedTab, setSelectedTab] = useState("overview");
  const { exportInvoices } = useBillingExport();

  const { data: planInstances } = useQuery({
    queryKey: ["plan-instances-for-churn"],
    queryFn: async () => {
      const data = await fetchAllPlanInstances();
      return data as unknown as PlanInstance[];
    },
  });

  if (isLoading) {
    return <Box sx={{ p: 4, textAlign: 'center' }}>Loading billing data...</Box>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>Subscription Billing</Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Comprehensive billing management and analytics
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={() => setShowGenerateDialog(true)}>
            <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Generate Invoice
          </Button>
          <Button variant="outline" onClick={() => setShowBulkDialog(true)}>
            <FileCopyIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Bulk Generate
          </Button>
          <Button
            variant="outline"
            onClick={() => exportInvoices.mutate(
              (invoices || []).map(inv => ({
                ...inv,
                due_date: inv.due_date ?? undefined,
                paid_amount: inv.paid_amount ?? 0
              }))
            )}
          >
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Export
          </Button>
        </Box>
      </Box>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="dunning">Dunning</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <BillingAnalyticsCard
            invoices={(invoices || []).map(inv => ({
              ...inv,
              due_date: inv.due_date ?? null,
              paid_amount: inv.paid_amount ?? 0
            }))}
          />
          <ChurnAnalyticsCard planInstances={planInstances || []} />
        </TabsContent>

        <TabsContent value="invoices">
          <InvoiceListCard
            invoices={(invoices || []).map(inv => ({
              ...inv,
              due_date: inv.due_date ?? null,
              paid_amount: inv.paid_amount ?? 0
            }))}
          />
        </TabsContent>

        <TabsContent value="payments">
          <PaymentHistoryCard payments={(payments as Payment[]) || []} />
        </TabsContent>

        <TabsContent value="dunning" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <DunningManagementCard />
          <AutomationSettingsCard />
        </TabsContent>

        <TabsContent value="reports" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <RevenueReportCard
            invoices={(invoices || []).map(inv => ({
              ...inv,
              due_date: inv.due_date ?? null,
              paid_amount: inv.paid_amount ?? 0
            }))}
          />
          <RevenueForecastCard
            invoices={(invoices || []).map(inv => ({
              ...inv,
              due_date: inv.due_date ?? null,
              paid_amount: inv.paid_amount ?? 0
            }))}
          />
          <ChurnAnalyticsCard planInstances={planInstances || []} />
        </TabsContent>

        <TabsContent value="activity" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <BillingHistoryCard history={(billingHistory || []) as BillingHistoryItem[]} />
        </TabsContent>

        <TabsContent value="settings" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <AutomationSettingsCard />
          <PaymentMethodsCard />
          <TaxConfigurationCard />
          <DiscountManagementCard />
          <NotificationPreferencesCard />
          <EmailTemplateManager />
        </TabsContent>
      </Tabs>

      <GenerateInvoiceDialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog} />
      <BulkInvoiceGenerationDialog open={showBulkDialog} onOpenChange={setShowBulkDialog} />
    </Box>
  );
}
