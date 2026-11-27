import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useBillingExport } from "@/hooks/useBillingExport";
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
import { AutomationSettingsCard } from "./billing/AutomationSettingsCard";
import { ErrorState } from "@/components/shared/ErrorState";
import { normalizeExactMoney } from "@/lib/exact-money";
import { useCompleteSubscriptionBilling } from "@/hooks/useCompleteSubscriptionBilling";
import { SubscriptionLedgerPageControls } from "./billing/SubscriptionLedgerPageControls";
import { TenantOffersPanel } from "@/components/tenancy-lifecycle/TenantOffersPanel";
import { invoicePaid } from "./billing/billing-invoice-fields";

export function SubscriptionBillingTab() {
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [bulkGenerateDialogOpen, setBulkGenerateDialogOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("overview");

  const {
    invoices,
    payments,
    billingHistory,
    invoiceTotal,
    paymentTotal,
    hasMoreInvoices,
    hasMorePayments,
    loadMoreInvoices,
    loadMorePayments,
    isLoadingMoreInvoices,
    isLoadingMorePayments,
    isLoading: isPageLoading,
    error: pageError,
    retry: retryPages,
  } = useSubscriptionBilling();
  const {
    invoices: completeInvoices,
    payments: completePayments,
    isLoading: isCompleteLedgerLoading,
    error: completeLedgerError,
    retry: retryCompleteLedger,
  } = useCompleteSubscriptionBilling();
  const { exportInvoices, exportPayments, exportBillingHistory } = useBillingExport();

  const isLoading = isPageLoading || isCompleteLedgerLoading;
  const error = pageError ?? completeLedgerError;
  const retry = () => {
    retryPages();
    void retryCompleteLedger();
  };

  const handleExport = () => {
    if (selectedTab === "invoices") {
      exportInvoices.mutate(completeInvoices.map(inv => ({
        ...inv,
        amount: normalizeExactMoney(inv.amount) ?? "0.00",
        due_date: inv.due_date ?? undefined,
        paid_amount: invoicePaid(inv)
      })));
    } else if (selectedTab === "payments") {
      exportPayments.mutate(completePayments.map(p => ({
        payment_reference: p.transaction_id ?? p.id,
        subscription_invoice_id: p.invoice_id,
        paid_at: p.processed_at ?? undefined,
        created_at: p.created_at,
        amount: p.amount,
        payment_method: p.method,
        transaction_ref: p.transaction_id ?? undefined,
        status: p.status,
      })));
    } else if (selectedTab === "activity" && billingHistory) {
      // The ledger row's `type` (invoice/payment/credit/refund) is both the
      // event and the entity kind; the export columns predate this shape.
      exportBillingHistory.mutate(billingHistory.map((h) => ({
        created_at: h.created_at,
        event_type: h.type,
        entity_type: h.type,
        description: h.description,
      })));
    }
  };

  if (isLoading) {
    return <Box role="status" sx={{ p: 4, textAlign: "center" }}>Loading billing data…</Box>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Subscription billing could not be loaded"
        message="No invoice, payment, or export result is available until the ledger reloads."
        retry={retry}
      />
    );
  }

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
              {selectedTab === "activity" ? "Export recent activity" : "Export"}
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
          {/* Feature 36 FR-009: approved offers are read-only; there is no self-subscribe action. */}
          <TenantOffersPanel />
          <BillingDashboard />
        </TabsContent>

        <TabsContent value="invoices" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <InvoiceListCard invoices={(invoices || []).map(inv => ({
            ...inv,
            amount: normalizeExactMoney(inv.amount) ?? "0.00",
            paid_amount: invoicePaid(inv)
          }))} />
          <SubscriptionLedgerPageControls
            loaded={invoices.length}
            total={invoiceTotal}
            hasMore={hasMoreInvoices}
            isLoadingMore={isLoadingMoreInvoices}
            noun="invoices"
            onLoadMore={() => { void loadMoreInvoices(); }}
          />
        </TabsContent>

        <TabsContent value="payments" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <PaymentHistoryCard payments={payments} />
          <SubscriptionLedgerPageControls
            loaded={payments.length}
            total={paymentTotal}
            hasMore={hasMorePayments}
            isLoadingMore={isLoadingMorePayments}
            noun="payments"
            onLoadMore={() => { void loadMorePayments(); }}
          />
        </TabsContent>

        <TabsContent value="dunning" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <DunningManagementCard />
          <CollectionReportCard invoices={completeInvoices.map(inv => ({
            ...inv,
            amount: normalizeExactMoney(inv.amount) ?? "0.00",
            paid_amount: invoicePaid(inv)
          }))} />
        </TabsContent>

        <TabsContent value="reports" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <BillingAnalyticsCard invoices={completeInvoices.map(inv => ({
            ...inv,
            amount: normalizeExactMoney(inv.amount) ?? "0.00",
            paid_amount: invoicePaid(inv)
          }))} />
          <RevenueReportCard invoices={completeInvoices.map(inv => ({
            ...inv,
            amount: normalizeExactMoney(inv.amount) ?? "0.00",
            paid_amount: invoicePaid(inv)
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
