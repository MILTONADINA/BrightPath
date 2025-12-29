import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DollarSign, CreditCard, Download, Loader2, AlertCircle } from "lucide-react";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { formatCurrency } from "@/lib/utils";
import { Invoice } from "@/types/common";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

interface FeePaymentCardProps {
  studentId: string;
}

interface InvoiceData {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number;
  balance: number;
  due_date: string;
  status: string;
}

export function FeePaymentCard({ studentId }: FeePaymentCardProps) {
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);

  // Fetch real invoice data from Supabase
  const { data: invoices = [], isLoading, error } = useQuery({
    queryKey: ["student-invoices", studentId],
    queryFn: async () => {
      if (!studentId) return [];

      const { data, error: invoiceError } = await supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          amount_paid,
          balance,
          due_date,
          status
        `)
        .eq("student_id", studentId)
        .in("status", ["issued", "partially_paid", "overdue"])
        .order("due_date", { ascending: true });

      if (invoiceError) {
        console.error("Error fetching invoices:", invoiceError);
        throw invoiceError;
      }

      return (data || []) as InvoiceData[];
    },
    enabled: !!studentId,
  });

  const totalBalance = invoices.reduce((sum, inv) => sum + (inv.balance || 0), 0);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-6 w-6 mb-2" />
          <p>Unable to load fee information</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Fee Payments
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
            <div>
              <p className="text-sm text-muted-foreground">Total Outstanding</p>
              <p className="text-2xl font-bold">{formatCurrency(totalBalance)}</p>
            </div>
            {totalBalance > 0 && (
              <Button onClick={() => setShowPaymentDialog(true)}>
                <CreditCard className="mr-2 h-4 w-4" />
                Make Payment
              </Button>
            )}
          </div>

          {invoices.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">
              No outstanding invoices
            </p>
          ) : (
            <div className="space-y-3">
              {invoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{invoice.invoice_number}</p>
                      <Badge variant={invoice.status === "paid" ? "default" : "secondary"}>
                        {invoice.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Due: {invoice.due_date ? format(new Date(invoice.due_date), "MMM d, yyyy") : "N/A"}
                    </p>
                    <p className="text-sm">
                      Balance: <span className="font-bold">{formatCurrency(invoice.balance || 0)}</span>
                    </p>
                  </div>
                  <Button variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {invoices[0] && (
        <MpesaPaymentDialog
          open={showPaymentDialog}
          onOpenChange={setShowPaymentDialog}
          invoice={invoices[0] as unknown as Invoice}
          balance={invoices[0].balance || 0}
        />
      )}
    </>
  );
}

