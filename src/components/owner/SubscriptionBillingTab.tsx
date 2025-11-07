import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Download, FileText, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useBillingExport } from "@/hooks/useBillingExport";
import { Payment } from "@/types/common";

// Analytics & Overview
import { BillingAnalyticsCard } from "./billing/BillingAnalyticsCard";
import { RevenueReportCard } from "./billing/RevenueReportCard";
import { BillingDashboard } from "./billing/BillingDashboard";

// Invoice Management
import { InvoiceListCard } from "./billing/InvoiceListCard";
import { GenerateInvoiceDialog } from "./billing/GenerateInvoiceDialog";
import { BulkInvoiceGenerationDialog } from "./billing/BulkInvoiceGenerationDialog";

// Payment Management
import { PaymentHistoryCard } from "./billing/PaymentHistoryCard";

// Dunning & Collections
import { DunningManagementCard } from "./billing/DunningManagementCard";
import { CollectionReportCard } from "./billing/CollectionReportCard";

// Activity & Audit
import { BillingHistoryCard } from "./billing/BillingHistoryCard";

// Settings
import { TaxConfigurationCard } from "./billing/TaxConfigurationCard";
import { PaymentMethodsCard } from "./billing/PaymentMethodsCard";
import { NotificationPreferencesCard } from "./billing/NotificationPreferencesCard";
import { EmailTemplateManager } from "./billing/EmailTemplateManager";
import { DiscountManagementCard } from "./billing/DiscountManagementCard";
import { AutomationSettingsCard } from "./billing/AutomationSettingsCard";

export function SubscriptionBillingTab() {
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [bulkGenerateDialogOpen, setBulkGenerateDialogOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("overview");

  const { invoices, payments, billingHistory } = useSubscriptionBilling();
  const { exportInvoices, exportPayments, exportBillingHistory } = useBillingExport();

  // Fetch plan instances for churn analytics
  const { data: _planInstances } = useQuery({
    queryKey: ["plan-instances"],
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
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data;
    },
  });

  const handleExport = () => {
    if (selectedTab === "invoices" && invoices) {
      exportInvoices.mutate(invoices.map(inv => ({
        ...inv,
        due_date: inv.due_date ?? undefined,
        paid_amount: inv.paid_amount ?? 0
      })));
    } else if (selectedTab === "payments" && payments) {
      exportPayments.mutate(payments.map(p => ({
        ...p,
        invoice_id: p.subscription_invoice_id ?? '',
        method: p.payment_method as 'cash' | 'mpesa' | 'bank_transfer' | 'card' | 'airtel_money' | 'mtn_momo'
      })));
    } else if (selectedTab === "activity" && billingHistory) {
      exportBillingHistory.mutate(billingHistory);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Billing"
        description="Manage subscription invoices, payments, and billing automation"
        actions={
          <div className="flex gap-2">
            <Button onClick={() => setGenerateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Generate Invoice
            </Button>
            <Button variant="outline" onClick={() => setBulkGenerateDialogOpen(true)}>
              <FileText className="mr-2 h-4 w-4" />
              Bulk Generate
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        }
      />

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="dunning">Dunning</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <BillingDashboard />
        </TabsContent>

        <TabsContent value="invoices" className="space-y-4">
          <InvoiceListCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <PaymentHistoryCard payments={(payments || []).map(p => ({
            ...p,
            invoice_id: p.subscription_invoice_id ?? '',
            method: p.payment_method as 'cash' | 'mpesa' | 'bank_transfer' | 'card' | 'airtel_money' | 'mtn_momo'
          })) as unknown as Payment[]} />
        </TabsContent>

        <TabsContent value="dunning" className="space-y-4">
          <DunningManagementCard />
          <CollectionReportCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
        </TabsContent>

        <TabsContent value="reports" className="space-y-4">
          <BillingAnalyticsCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
          <RevenueReportCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <BillingHistoryCard history={billingHistory || []} />
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <TaxConfigurationCard />
          <PaymentMethodsCard />
          <NotificationPreferencesCard />
          <EmailTemplateManager />
          <DiscountManagementCard />
          <AutomationSettingsCard />
        </TabsContent>
      </Tabs>

      <GenerateInvoiceDialog open={generateDialogOpen} onOpenChange={setGenerateDialogOpen} />
      <BulkInvoiceGenerationDialog
        open={bulkGenerateDialogOpen}
        onOpenChange={setBulkGenerateDialogOpen}
      />
    </div>
  );
}
