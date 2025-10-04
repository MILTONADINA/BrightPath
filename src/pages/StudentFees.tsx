import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, DollarSign, Receipt, CreditCard, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";

export default function StudentFees() {
  const { profile } = useAuth();
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [mpesaDialogOpen, setMpesaDialogOpen] = useState(false);

  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile?.id)
        .maybeSingle();
      
      if (error) throw error;
      if (!data) {
        throw new Error('Student record not found. This account may not be linked to a student profile.');
      }
      return data;
    },
    enabled: !!profile?.id,
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["student-invoices", studentData?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at,
          terms (
            name,
            term_number
          ),
          invoice_items (
            description,
            amount
          ),
          payments (
            id,
            amount,
            method,
            status,
            paid_at,
            payment_reference
          )
        `)
        .eq("student_id", studentData?.id)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!studentData?.id,
  });

  if (studentLoading || invoicesLoading) {
    return <LoadingSpinner />;
  }

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>Student profile not found</AlertDescription>
      </Alert>
    );
  }

  const totalOwed = invoices?.reduce(
    (sum, inv) => sum + (Number(inv.total_amount) - Number(inv.paid_amount || 0)),
    0
  ) || 0;

  const totalPaid = invoices?.reduce(
    (sum, inv) => sum + Number(inv.paid_amount || 0),
    0
  ) || 0;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Fees</h1>
          <p className="text-muted-foreground">View your fee statements and payments</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
            <DollarSign className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              {formatCurrency(totalPaid, "KES")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Balance</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">
              {formatCurrency(totalOwed, "KES")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{invoices?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Invoices List */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Statements</CardTitle>
          <CardDescription>Your invoices and payment history</CardDescription>
        </CardHeader>
        <CardContent>
          {!invoices || invoices.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No invoices found
            </div>
          ) : (
            <div className="space-y-4">
              {invoices.map((invoice) => {
                const balance = Number(invoice.total_amount) - Number(invoice.paid_amount || 0);
                return (
                  <div
                    key={invoice.id}
                    className="border rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{invoice.invoice_number}</h3>
                        <p className="text-sm text-muted-foreground">
                          {invoice.terms?.name} • Due: {new Date(invoice.due_date).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={invoice.status === "paid" ? "default" : "secondary"}>
                        {invoice.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Total Amount</p>
                        <p className="font-semibold">
                          {formatCurrency(Number(invoice.total_amount), "KES")}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Paid</p>
                        <p className="font-semibold text-success">
                          {formatCurrency(Number(invoice.paid_amount || 0), "KES")}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Balance</p>
                        <p className="font-semibold text-warning">
                          {formatCurrency(balance, "KES")}
                        </p>
                      </div>
                    </div>

                    {/* Invoice Items */}
                    <div className="border-t pt-3 space-y-2">
                      <p className="text-sm font-medium">Items:</p>
                      {invoice.invoice_items?.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{item.description}</span>
                          <span>{formatCurrency(Number(item.amount), "KES")}</span>
                        </div>
                      ))}
                    </div>

                    {/* Payment History */}
                    {invoice.payments && invoice.payments.length > 0 && (
                      <div className="border-t pt-3 space-y-2">
                        <p className="text-sm font-medium flex items-center gap-2">
                          <CreditCard className="h-4 w-4" />
                          Payment History:
                        </p>
                        {invoice.payments.map((payment) => (
                          <div key={payment.id} className="flex justify-between text-sm">
                            <div>
                              <span className="text-muted-foreground">
                                {new Date(payment.paid_at).toLocaleDateString()} • {payment.method}
                              </span>
                              <p className="text-xs text-muted-foreground">
                                Ref: {payment.payment_reference}
                              </p>
                            </div>
                            <span className="font-medium text-success">
                              {formatCurrency(Number(payment.amount), "KES")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Payment Actions */}
                    {balance > 0 && (
                      <div className="border-t pt-3">
                        <Button
                          className="w-full"
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setMpesaDialogOpen(true);
                          }}
                        >
                          <Smartphone className="mr-2 h-4 w-4" />
                          Pay with M-Pesa
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* M-Pesa Payment Dialog */}
      {selectedInvoice && (
        <MpesaPaymentDialog
          open={mpesaDialogOpen}
          onOpenChange={setMpesaDialogOpen}
          invoice={selectedInvoice}
          balance={Number(selectedInvoice.total_amount) - Number(selectedInvoice.paid_amount || 0)}
        />
      )}
    </div>
  );
}
