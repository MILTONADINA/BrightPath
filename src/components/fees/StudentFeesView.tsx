import { useAuth } from "@/contexts/AuthContext";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { RecordPaymentDialog } from "./RecordPaymentDialog";
import { Invoice } from "@/types/common";

export function StudentFeesView() {
  const { profile } = useAuth();
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile?.id as string)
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
          *,
          terms (name),
          invoice_items (*)
        `)
        .eq("student_id", studentData?.id as string)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!studentData?.id,
  });

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["student-payments", studentData?.id],
    queryFn: async () => {
      if (!invoices) return [];

      const invoiceIds = invoices.map(inv => inv.id);

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          invoice_id,
          amount,
          status,
          method,
          payment_reference,
          transaction_ref,
          phone_number,
          provider,
          paid_at,
          created_at
        `)
        .in("invoice_id", invoiceIds)
        .eq("status", "completed")
        .order("paid_at", { ascending: false })
        .limit(200);

      if (error) throw error;
      return data;
    },
    enabled: !!invoices,
  });

  if (studentLoading || invoicesLoading || paymentsLoading) {
    return <LoadingSpinner />;
  }

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>Student profile not found</AlertDescription>
      </Alert>
    );
  }

  const totalDue = invoices?.reduce((sum, inv) =>
    sum + (inv.total_amount - (inv.paid_amount || 0)), 0
  ) || 0;

  const totalPaid = invoices?.reduce((sum, inv) =>
    sum + (inv.paid_amount || 0), 0
  ) || 0;

  const pendingInvoices = invoices?.filter(inv => inv.status === 'pending').length || 0;

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-1 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-6 sm:p-5 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Total Due</CardTitle>
            <AttachMoneyIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-destructive" />
          </CardHeader>
          <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold text-destructive">
              KES {totalDue.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-6 sm:p-5 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Total Paid</CardTitle>
            <CreditCardIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-success" />
          </CardHeader>
          <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold text-success">
              KES {totalPaid.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-6 sm:p-5 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Pending Invoices</CardTitle>
            <AccessTimeIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-warning" />
          </CardHeader>
          <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold text-warning">
              {pendingInvoices}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Invoices List */}
      <Card>
        <CardHeader className="p-6 sm:p-5 md:p-6">
          <CardTitle className="text-2xl sm:text-xl md:text-lg">Fee Invoices</CardTitle>
          <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1">Your fee statements and payment history</CardDescription>
        </CardHeader>
        <CardContent className="p-6 sm:p-5 md:p-6">
          {!invoices || invoices.length === 0 ? (
            <div className="text-center py-12 sm:py-10 md:py-8 text-muted-foreground">
              <p className="text-xl sm:text-lg md:text-base">No invoices found</p>
            </div>
          ) : (
            <div className="space-y-5 sm:space-y-4">
              {invoices.map((invoice) => {
                const balance = invoice.total_amount - (invoice.paid_amount || 0);

                return (
                  <div
                    key={invoice.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">
                          Invoice #{invoice.invoice_number}
                        </h3>
                        <Badge variant={invoice.status === 'paid' ? 'default' : 'destructive'}>
                          {invoice.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {invoice.terms?.name} • Due: {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : 'No due date'}
                      </p>
                      <div className="text-sm mt-1">
                        Items: {invoice.invoice_items?.length || 0}
                      </div>
                    </div>
                    <div className="text-right space-y-2">
                      <div>
                        <div className="text-sm text-muted-foreground">Total</div>
                        <div className="text-lg font-bold">
                          KES {invoice.total_amount.toLocaleString()}
                        </div>
                      </div>
                      {balance > 0 && (
                        <>
                          <div>
                            <div className="text-sm text-muted-foreground">Balance</div>
                            <div className="text-lg font-bold text-destructive">
                              KES {balance.toLocaleString()}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => setSelectedInvoice(invoice as Invoice)}
                          >
                            Make Payment
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      {payments && payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Payments</CardTitle>
            <CardDescription>Your payment transaction history</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {payments.slice(0, 5).map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div>
                    <p className="font-medium">{payment.payment_reference}</p>
                    <p className="text-sm text-muted-foreground">
                      {payment.method} • {payment.paid_at ? new Date(payment.paid_at).toLocaleDateString() : 'No date'}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-success">
                      KES {payment.amount.toLocaleString()}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {payment.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedInvoice && (
        <RecordPaymentDialog
          invoice={selectedInvoice}
          balance={selectedInvoice.total_amount - (selectedInvoice.paid_amount || 0)}
          open={!!selectedInvoice}
          onOpenChange={(open) => !open && setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}
