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

export function SubscriptionBillingView() {
  const { profile } = useAuth();
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
        const { data } = await backendApi.get("/finance/invoices", {
          params: { tenant_id: profile.tenant_id, limit: 100 },
        });

        setInvoices((data || []).map((inv: Record<string, unknown>) => ({
          ...inv,
          billing_period_start: inv.created_at,
          billing_period_end: inv.due_date
        })) as BillingInvoice[]);
      } catch {
        // If endpoint doesn't exist yet, set empty invoices
        setInvoices([]);
      }
      setIsLoading(false);
    };
    
    fetchInvoices();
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
          <SubscriptionPlanCard 
            plan={{
              ...planInstance,
              annual_price: planInstance.annual_price ?? 0,
              template_snapshot: typeof planInstance.template_snapshot === 'string'
                ? (() => { try { return JSON.parse(planInstance.template_snapshot); } catch { return {}; } })()
                : planInstance.template_snapshot
            }} 
          />
        )}
        <SubscriptionInvoiceList invoices={(invoices || []).slice(0, 5)} />
      </TabsContent>

      <TabsContent value="invoices">
        <SubscriptionInvoiceList invoices={invoices || []} />
      </TabsContent>

      <TabsContent value="payments">
        <PaymentMethodManager />
      </TabsContent>
    </Tabs>
  );
}
