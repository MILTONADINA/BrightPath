import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { FileText, Download, DollarSign, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { MpesaSubscriptionPaymentDialog } from "../owner/billing/MpesaSubscriptionPaymentDialog";
import { SubscriptionInvoiceList } from "./SubscriptionInvoiceList";
import { SubscriptionPlanCard } from "./SubscriptionPlanCard";
import { PaymentMethodManager } from "./PaymentMethodManager";

export function SubscriptionBillingView() {
  const { profile } = useAuth();
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch plan instance
  const { data: planInstance } = useQuery({
    queryKey: ["plan-instance", profile?.tenant_id],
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
        .eq("tenant_id", profile?.tenant_id!)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data;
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
      
      // @ts-ignore - subscription_invoices table not yet in generated types
      const { data } = await supabase
        .from("subscription_invoices")
        .select(`
          id,
          tenant_id,
          organization_id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(100);

      setInvoices(data || []);
      setIsLoading(false);
    };
    
    fetchInvoices();
  }, [profile?.tenant_id]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          Loading subscription billing information...
        </CardContent>
      </Card>
    );
  }

  return (
    <Tabs defaultValue="overview" className="space-y-6">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="invoices">Invoices</TabsTrigger>
        <TabsTrigger value="payments">Payment Methods</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="space-y-6">
        {planInstance && (
          <SubscriptionPlanCard 
            plan={{
              ...planInstance,
              template_snapshot: typeof planInstance.template_snapshot === 'string'
                ? JSON.parse(planInstance.template_snapshot)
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
