import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { formatCurrency } from "@/lib/utils";
import { Invoice } from "@/types/common";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface FeePaymentCardProps {
  studentId: string;
}

export function FeePaymentCard({ studentId }: FeePaymentCardProps) {
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ["student-invoices", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select("*")
        .eq("student_id", studentId)
        .order("due_date", { ascending: true });

      if (error) throw error;
      return data as Invoice[];
    },
    enabled: !!studentId,
  });

  const totalBalance = invoices.reduce((sum, inv) => sum + (inv.balance || 0), 0);
  const earliestUnpaidInvoice = invoices.find(inv => inv.status !== "paid");

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          Loading fee details...
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AttachMoneyIcon className="h-5 w-5" />
            Fee Payments
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
            <div>
              <p className="text-sm text-muted-foreground">Total Outstanding</p>
              <p className="text-2xl font-bold">{formatCurrency(totalBalance)}</p>
            </div>
            <Button 
              onClick={() => setShowPaymentDialog(true)}
              disabled={totalBalance <= 0}
            >
              <CreditCardIcon className="mr-2 h-4 w-4" />
              Make Payment
            </Button>
          </div>

          <div className="space-y-3">
            {invoices.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground text-sm">
                No invoices found
              </div>
            ) : (
              invoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{invoice.invoice_number}</p>
                      <Badge variant={invoice.status === "paid" ? "default" : "secondary"}>
                        {invoice.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">Due: {new Date(invoice.due_date).toLocaleDateString()}</p>
                    <p className="text-sm">
                      Balance: <span className="font-bold">{formatCurrency(invoice.balance)}</span>
                    </p>
                  </div>
                  <Button variant="outline" size="sm">
                    <DownloadIcon className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {earliestUnpaidInvoice && (
        <MpesaPaymentDialog
          open={showPaymentDialog}
          onOpenChange={setShowPaymentDialog}
          invoice={earliestUnpaidInvoice}
          balance={earliestUnpaidInvoice.balance}
        />
      )}
    </>
  );
}
