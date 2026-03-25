import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useQuery } from "@tanstack/react-query";
import { fetchAllPlanInstances } from "@/lib/api/owner";
import { useBillingExport } from "@/hooks/useBillingExport";
import { Payment } from "@/types/common";
import { Box } from "@mui/material";

import { BillingAnalyticsCard } from "./billing/BillingAnalyticsCard";
import { RevenueReportCard } from "./billing/RevenueReportCard";
import { BillingDashboard } from "./billing/BillingDashboard";
import { InvoiceListCard } from "./billing/InvoiceListCard";
import { GenerateInvoiceDialog } from "./billing/GenerateInvoiceDialog";
import { BulkInvoiceGenerationDialog } from "./billing/BulkInvoiceGenerationDialog";
import { PaymentHistoryCard } from "./billing/PaymentHistoryCard";
import { DunningManagementCard } from "./billing/DunningManagementCard";
import { CollectionReportCard } from "./billing/CollectionReportCard";
import { BillingHistoryCard } from "./billing/BillingHistoryCard";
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

  const { data: _planInstances } = useQuery({
    queryKey: ["plan-instances"],
    queryFn: async () => {
      return await fetchAllPlanInstances();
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
      // @ts-expect-error - Payment type mismatch between subscription and invoice payments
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Subscription Billing"
        description="Manage subscription invoices, payments, and billing automation"
        actions={
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={() => setGenerateDialogOpen(true)}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Generate Invoice
            </Button>
            <Button variant="outline" onClick={() => setBulkGenerateDialogOpen(true)}>
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Bulk Generate
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Export
            </Button>
          </Box>
        }
      />

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(7, 1fr)' }}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="dunning">Dunning</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <BillingDashboard />
        </TabsContent>

        <TabsContent value="invoices" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <InvoiceListCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
        </TabsContent>

        <TabsContent value="payments" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <PaymentHistoryCard payments={(payments as Payment[]) || []} />
        </TabsContent>

        <TabsContent value="dunning" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <DunningManagementCard />
          <CollectionReportCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
        </TabsContent>

        <TabsContent value="reports" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <BillingAnalyticsCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
          <RevenueReportCard invoices={(invoices || []).map(inv => ({
            ...inv,
            paid_amount: inv.paid_amount ?? 0
          }))} />
        </TabsContent>

        <TabsContent value="activity" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <BillingHistoryCard history={billingHistory || []} />
        </TabsContent>

        <TabsContent value="settings" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
    </Box>
  );
}
