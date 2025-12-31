import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";

export default function StudentFees() {
  const { profile } = useAuth();
  const [selectedInvoice, setSelectedInvoice] = useState<{
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    balance: number;
    status: string;
    due_date: string;
  } | null>(null);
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
        <ErrorIcon className="h-4 w-4" />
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
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 space-y-8 sm:space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-5xl sm:text-3xl font-bold">My Fees</h1>
          <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">View your fee statements and payments</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-6 sm:gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-2">
            <CardTitle className="text-lg sm:text-sm font-medium">Total Paid</CardTitle>
            <AttachMoneyIcon className="h-8 w-8 sm:h-4 sm:w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl sm:text-2xl font-bold text-success">
              {formatCurrency(totalPaid, "KES")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-2">
            <CardTitle className="text-lg sm:text-sm font-medium">Balance</CardTitle>
            <ErrorIcon className="h-8 w-8 sm:h-4 sm:w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl sm:text-2xl font-bold text-warning">
              {formatCurrency(totalOwed, "KES")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-2">
            <CardTitle className="text-lg sm:text-sm font-medium">Total Invoices</CardTitle>
            <ReceiptIcon className="h-8 w-8 sm:h-4 sm:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl sm:text-2xl font-bold">{invoices?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Invoices List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl sm:text-xl">Fee Statements</CardTitle>
          <CardDescription className="text-lg sm:text-base">Your invoices and payment history</CardDescription>
        </CardHeader>
        <CardContent>
          {!invoices || invoices.length === 0 ? (
            <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">
              No invoices found
            </div>
          ) : (
            <div className="space-y-6 sm:space-y-4">
              {invoices.map((invoice) => {
                const balance = Number(invoice.total_amount) - Number(invoice.paid_amount || 0);
                return (
                  <div
                    key={invoice.id}
                    className="border rounded-lg p-6 sm:p-4 space-y-5 sm:space-y-3"
                  >
                    <div className="flex items-center justify-between gap-4 sm:gap-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-xl sm:text-base font-semibold">{invoice.invoice_number}</h3>
                        <p className="text-base sm:text-sm text-muted-foreground mt-1">
                          {invoice.terms?.name} • Due: {new Date(invoice.due_date).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={invoice.status === "paid" ? "default" : "secondary"} className="shrink-0">
                        {invoice.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-6 sm:gap-4 text-base sm:text-sm">
                      <div>
                        <p className="text-muted-foreground">Total Amount</p>
                        <p className="text-xl sm:text-base font-semibold mt-1">
                          {formatCurrency(Number(invoice.total_amount), "KES")}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Paid</p>
                        <p className="text-xl sm:text-base font-semibold text-success mt-1">
                          {formatCurrency(Number(invoice.paid_amount || 0), "KES")}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Balance</p>
                        <p className="text-xl sm:text-base font-semibold text-warning mt-1">
                          {formatCurrency(balance, "KES")}
                        </p>
                      </div>
                    </div>

                    {/* Invoice Items */}
                    <div className="border-t pt-5 sm:pt-3 space-y-3 sm:space-y-2">
                      <p className="text-base sm:text-sm font-medium">Items:</p>
                      {invoice.invoice_items?.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-base sm:text-sm">
                          <span className="text-muted-foreground">{item.description}</span>
                          <span>{formatCurrency(Number(item.amount), "KES")}</span>
                        </div>
                      ))}
                    </div>

                    {/* Payment History */}
                    {invoice.payments && invoice.payments.length > 0 && (
                      <div className="border-t pt-5 sm:pt-3 space-y-3 sm:space-y-2">
                        <p className="text-base sm:text-sm font-medium flex items-center gap-2">
                          <CreditCardIcon className="h-6 w-6 sm:h-4 sm:w-4" />
                          Payment History:
                        </p>
                        {invoice.payments.map((payment) => (
                          <div key={payment.id} className="flex justify-between text-base sm:text-sm">
                            <div>
                              <span className="text-muted-foreground">
                                {new Date(payment.paid_at).toLocaleDateString()} • {payment.method}
                              </span>
                              <p className="text-sm sm:text-xs text-muted-foreground mt-1">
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
                      <div className="border-t pt-5 sm:pt-3">
                        <Button
                          className="w-full touch-manipulation min-h-[56px] sm:min-h-[44px]"
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setMpesaDialogOpen(true);
                          }}
                        >
                          <SmartphoneIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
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
