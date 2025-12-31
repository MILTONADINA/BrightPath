import { Button } from "@/components/ui/button";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DownloadIcon from "@mui/icons-material/Download";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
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
import { supabase } from "@/integrations/supabase/client";
import { BulkInvoiceGenerationDialog } from "./billing/BulkInvoiceGenerationDialog";
import { useBillingExport } from "@/hooks/useBillingExport";
import { BillingHistoryItem, Payment, PlanInstance } from "@/types/common";

export function BillingTab() {
  const { invoices, payments, billingHistory, isLoading } = useSubscriptionBilling();
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [selectedTab, setSelectedTab] = useState("overview");
  const { exportInvoices } = useBillingExport();

  // Fetch plan instances for churn analytics
  const { data: planInstances } = useQuery({
    queryKey: ["plan-instances-for-churn"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_instances")
        .select(`
          id,
          tenant_id,
          organization_id,
          template_id,
          template_snapshot,
          status,
          effective_date,
          end_date,
          cadence,
          monthly_price,
          annual_price,
          created_at,
          updated_at
        `)
        .limit(100);
      if (error) throw error;
      return data as PlanInstance[] || [];
    },
  });

  if (isLoading) {
    return <div className="p-8 text-center">Loading billing data...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Subscription Billing</h3>
          <p className="text-sm text-muted-foreground">
            Comprehensive billing management and analytics
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowGenerateDialog(true)}>
            <AttachMoneyIcon className="mr-2 h-4 w-4" />
            Generate Invoice
          </Button>
          <Button variant="outline" onClick={() => setShowBulkDialog(true)}>
            <FileStack className="mr-2 h-4 w-4" />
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
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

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

        <TabsContent value="overview" className="space-y-6">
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

        <TabsContent value="dunning" className="space-y-6">
          <DunningManagementCard />
          <AutomationSettingsCard />
        </TabsContent>

        <TabsContent value="reports" className="space-y-6">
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

        <TabsContent value="activity" className="space-y-6">
          <BillingHistoryCard history={(billingHistory || []) as BillingHistoryItem[]} />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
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
    </div>
  );
}
