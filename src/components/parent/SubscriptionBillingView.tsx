import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { FileText, Download, DollarSign, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import { useState, useEffect } from "react";
import { MpesaSubscriptionPaymentDialog } from "../owner/billing/MpesaSubscriptionPaymentDialog";

export function SubscriptionBillingView() {
  const { profile } = useAuth();
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      setInvoices(data || []);
      setIsLoading(false);
    };
    
    fetchInvoices();
  }, [profile?.tenant_id]);

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      paid: "default",
      pending: "secondary",
      overdue: "destructive",
    };
    return <Badge variant={variants[status] || "secondary"}>{status}</Badge>;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case "pending":
        return <Clock className="h-4 w-4 text-orange-600" />;
      default:
        return <FileText className="h-4 w-4 text-muted-foreground" />;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          Loading subscription billing information...
        </CardContent>
      </Card>
    );
  }

  const activeInvoice = invoices?.find(inv => (inv as any).status === "pending") || invoices?.[0];
  const pastInvoices = invoices?.filter(inv => (inv as any).id !== activeInvoice?.id) || [];

  return (
    <div className="space-y-6">
      {/* Current Invoice Card */}
      {activeInvoice && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Current Subscription</CardTitle>
                <CardDescription>Your school's subscription invoice</CardDescription>
              </div>
              {getStatusBadge((activeInvoice as any).status)}
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Invoice Number</div>
                <div className="font-medium">{(activeInvoice as any).invoice_number}</div>
              </div>

              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Billing Period</div>
                <div className="font-medium">
                  {format(new Date((activeInvoice as any).billing_period_start), "MMM dd")} -{" "}
                  {format(new Date((activeInvoice as any).billing_period_end), "MMM dd, yyyy")}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Total Amount</div>
                <div className="text-2xl font-bold">
                  KES {((activeInvoice as any).total_amount || 0).toLocaleString()}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Due Date</div>
                <div className="font-medium">
                  {(activeInvoice as any).due_date
                    ? format(new Date((activeInvoice as any).due_date), "MMM dd, yyyy")
                    : "N/A"}
                </div>
              </div>
            </div>

            {(activeInvoice as any).status === "pending" && (
              <div className="space-y-3">
                <div className="p-4 bg-muted rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Amount Due</div>
                      <div className="text-2xl font-bold text-primary">
                        KES {(((activeInvoice as any).total_amount || 0) - ((activeInvoice as any).paid_amount || 0)).toLocaleString()}
                      </div>
                    </div>
                    {((activeInvoice as any).paid_amount || 0) > 0 && (
                      <div className="text-right">
                        <div className="text-sm text-muted-foreground">Paid</div>
                        <div className="font-medium">
                          KES {((activeInvoice as any).paid_amount || 0).toLocaleString()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => setSelectedInvoice(activeInvoice)}
                    className="flex-1"
                  >
                    <DollarSign className="mr-2 h-4 w-4" />
                    Pay with M-Pesa
                  </Button>
                  <Button variant="outline">
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </div>
              </div>
            )}

            {(activeInvoice as any).status === "paid" && (
              <div className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-950 rounded-lg text-green-700 dark:text-green-300">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">This invoice has been paid in full</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Payment History */}
      {pastInvoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>Previous subscription invoices</CardDescription>
          </CardHeader>

          <CardContent>
            <div className="space-y-3">
              {pastInvoices.map((invoice) => (
                <div
                  key={(invoice as any).id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3">
                    {getStatusIcon((invoice as any).status)}
                    <div>
                      <div className="font-medium">{(invoice as any).invoice_number}</div>
                      <div className="text-sm text-muted-foreground">
                        {format(new Date((invoice as any).billing_period_start), "MMM dd")} -{" "}
                        {format(new Date((invoice as any).billing_period_end), "MMM dd, yyyy")}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {getStatusBadge((invoice as any).status)}
                    <div className="text-right">
                      <div className="font-medium">
                        KES {((invoice as any).total_amount || 0).toLocaleString()}
                      </div>
                      {((invoice as any).paid_amount || 0) > 0 && (invoice as any).status !== "paid" && (
                        <div className="text-sm text-muted-foreground">
                          Paid: KES {((invoice as any).paid_amount || 0).toLocaleString()}
                        </div>
                      )}
                    </div>
                    <Button variant="ghost" size="sm">
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedInvoice && (
        <MpesaSubscriptionPaymentDialog
          invoice={selectedInvoice}
          open={!!selectedInvoice}
          onOpenChange={(open) => !open && setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}
