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

interface FeePaymentCardProps {
  studentId: string;
}

export function FeePaymentCard({ studentId: _studentId }: FeePaymentCardProps) {
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);

  // Mock data - in real app, fetch from API
  const invoices = [
    {
      id: "1",
      invoice_number: "INV-2025-001",
      total_amount: 50000,
      paid_amount: 30000,
      balance: 20000,
      due_date: "2025-10-15",
      status: "partial",
    },
    {
      id: "2",
      invoice_number: "INV-2025-002",
      total_amount: 25000,
      paid_amount: 0,
      balance: 25000,
      due_date: "2025-10-30",
      status: "pending",
    },
  ];

  const totalBalance = invoices.reduce((sum, inv) => sum + inv.balance, 0);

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
            <Button onClick={() => setShowPaymentDialog(true)}>
              <CreditCardIcon className="mr-2 h-4 w-4" />
              Make Payment
            </Button>
          </div>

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
                  <p className="text-sm text-muted-foreground">Due: {invoice.due_date}</p>
                  <p className="text-sm">
                    Balance: <span className="font-bold">{formatCurrency(invoice.balance)}</span>
                  </p>
                </div>
                <Button variant="outline" size="sm">
                  <DownloadIcon className="mr-2 h-4 w-4" />
                  Download
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {invoices[0] && (
        <MpesaPaymentDialog
          open={showPaymentDialog}
          onOpenChange={setShowPaymentDialog}
          invoice={invoices[0] as Invoice}
          balance={invoices[0].balance}
        />
      )}
    </>
  );
}
