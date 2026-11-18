import { Alert } from "@mui/material";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { backendApi } from "@/lib/api/backendApi";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { SubscriptionInvoiceList } from "./SubscriptionInvoiceList";
import { SubscriptionPlanCard } from "./SubscriptionPlanCard";
import { PaymentMethodManager } from "./PaymentMethodManager";
import { BillingInvoice } from "@/types/common";
import { fetchInvoiceRows } from "@/lib/api/financial/invoice-list-pages";

export function SubscriptionBillingView() {
  const { profile } = useAuth();
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Fetch plan instance
  const { data: planInstance } = useQuery({
    queryKey: ["plan-instance", profile?.tenant_id],
    queryFn: async () => {
      // Realigned to the canonical tenant-scoped /finance/plan-instances list
      // (tenant derived from JWT server-side); take the first active instance.
      const { data } = await backendApi.get("/finance/plan-instances");
      return Array.isArray(data) ? data[0] : data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch invoices on mount
  useEffect(() => {
    const fetchInvoices = async () => {
      if (!profile?.tenant_id) {
        setIsLoading(false);
        return;
      }

      try {
        // Tenant is derived from the JWT server-side; passing tenant_id as a
        // query param is rejected as non-whitelisted (400) by the global
        // forbidNonWhitelisted ValidationPipe, so it must NOT be sent.
        const data = await fetchInvoiceRows({ limit: 100 });

        const rows: BillingInvoice[] = (data || []).map((inv) => ({
          ...inv,
          organization_id: inv.organization_id ?? null,
          plan_instance_id: null,
          billing_period_start: inv.created_at,
          billing_period_end: inv.due_date,
          total_amount: inv.total_amount ?? "0.00",
          paid_amount: inv.amount_paid ?? "0.00",
          paid_at: null,
          // BillingInvoice's optional extended fields are absent-or-string;
          // the wire row carries an explicit null for "not set".
          subtotal: inv.subtotal ?? undefined,
          discount_amount: inv.discount_amount ?? undefined,
          notes: inv.notes ?? undefined,
        }));
        setInvoices(rows);
        setLoadError(false);
      } catch {
        // Surface a genuine fetch failure instead of masquerading as "no invoices".
        setInvoices([]);
        setLoadError(true);
      }
      setIsLoading(false);
    };

    void fetchInvoices(); // fetchInvoices catches its own errors
  }, [profile?.tenant_id]);

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ p: 4, textAlign: 'center' }}>
          Loading subscription billing information...
        </CardContent>
      </Card>
    );
  }

  return (
    <Tabs defaultValue="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="invoices">Invoices</TabsTrigger>
        <TabsTrigger value="payments">Payment Methods</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {planInstance && (
          // R57: pass the real /finance/plan-instances row through; the card now
          // binds to its actual fields (plan_name/start_date/end_date/status).
          <SubscriptionPlanCard plan={planInstance} />
        )}
        {loadError && (
          <Alert severity="error" data-testid="invoices-load-error">
            Unable to load invoices. Please try again later.
          </Alert>
        )}
        <SubscriptionInvoiceList invoices={(invoices || []).slice(0, 5)} />
      </TabsContent>

      <TabsContent value="invoices">
        {loadError && (
          <Alert severity="error">
            Unable to load invoices. Please try again later.
          </Alert>
        )}
        <SubscriptionInvoiceList invoices={invoices || []} />
      </TabsContent>

      <TabsContent value="payments">
        <PaymentMethodManager />
      </TabsContent>
    </Tabs>
  );
}
