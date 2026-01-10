import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { useState } from "react";
import { InvoiceDetailDialog } from "@/components/owner/billing/InvoiceDetailDialog";
import { MpesaSubscriptionPaymentDialog } from "@/components/owner/billing/MpesaSubscriptionPaymentDialog";
import { BillingInvoice } from "@/types/common";

export function SubscriptionInvoiceList({ invoices }: { invoices: BillingInvoice[] }) {
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoice | null>(null);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "default";
      case "pending":
        return "secondary";
      case "overdue":
        return "destructive";
      case "cancelled":
        return "outline";
      default:
        return "outline";
    }
  };

  const handleViewInvoice = (invoice: BillingInvoice) => {
    setSelectedInvoice(invoice);
    setShowDetailDialog(true);
  };

  const handlePayInvoice = (invoice: BillingInvoice) => {
    setSelectedInvoice(invoice);
    setShowPaymentDialog(true);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Subscription Invoices</CardTitle>
          <CardDescription>View and pay your school subscription invoices</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Billing Period</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No invoices found
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                    <TableCell>
                      {format(new Date(invoice.billing_period_start), "MMM dd")} -{" "}
                      {format(new Date(invoice.billing_period_end), "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">KES {invoice.total_amount.toLocaleString()}</div>
                        {invoice.paid_amount > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Paid: KES {invoice.paid_amount.toLocaleString()}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(invoice.status)}>{invoice.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {invoice.due_date ? format(new Date(invoice.due_date), "MMM dd, yyyy") : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewInvoice(invoice)}
                        >
                          <VisibilityIcon className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        {invoice.status !== "paid" && invoice.status !== "cancelled" && (
                          <Button
                            size="sm"
                            onClick={() => handlePayInvoice(invoice)}
                          >
                            <CreditCardIcon className="h-4 w-4 mr-1" />
                            Pay
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selectedInvoice && (
        <>
          <InvoiceDetailDialog
            invoice={selectedInvoice}
            open={showDetailDialog}
            onOpenChange={setShowDetailDialog}
          />
          <MpesaSubscriptionPaymentDialog
            invoice={selectedInvoice}
            open={showPaymentDialog}
            onOpenChange={setShowPaymentDialog}
          />
        </>
      )}
    </>
  );
}
