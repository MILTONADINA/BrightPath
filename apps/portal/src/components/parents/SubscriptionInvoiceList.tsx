import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { InvoiceDetailDialog } from "@/components/owner/billing/InvoiceDetailDialog";
import { MpesaSubscriptionPaymentDialog } from "@/components/owner/billing/MpesaSubscriptionPaymentDialog";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatSubscriptionMoney } from "@/lib/subscription-currency";
import { compareExactMoney } from "@/lib/exact-money";

type CurrencyBillingInvoice = BillingInvoice & { currency?: string | null };

export function SubscriptionInvoiceList({ invoices }: { invoices: CurrencyBillingInvoice[] }) {
  const [selectedInvoice, setSelectedInvoice] = useState<CurrencyBillingInvoice | null>(null);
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

  const handleViewInvoice = (invoice: CurrencyBillingInvoice) => {
    setSelectedInvoice(invoice);
    setShowDetailDialog(true);
  };

  const handlePayInvoice = (invoice: CurrencyBillingInvoice) => {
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
                  <TableCell colSpan={6} sx={{ textAlign: 'center', color: 'text.secondary' }}>
                    No invoices found
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{invoice.invoice_number}</TableCell>
                    <TableCell>
                      {formatDbDate(invoice.billing_period_start, "MMM dd")} -{" "}
                      {formatDbDate(invoice.billing_period_end, "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell>
                      <div>
                        <Box sx={{ fontWeight: 500 }}>{formatSubscriptionMoney(invoice.total_amount, invoice.currency)}</Box>
                        {compareExactMoney(invoice.paid_amount, "0.00") === 1 && (
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Paid: {formatSubscriptionMoney(invoice.paid_amount, invoice.currency)}
                          </Box>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(invoice.status)}>{invoice.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {invoice.due_date ? formatDbDate(invoice.due_date, "MMM dd, yyyy") : "-"}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewInvoice(invoice)}
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          View
                        </Button>
                        {invoice.status !== "paid" && invoice.status !== "cancelled" && (
                          <Button
                            size="sm"
                            onClick={() => handlePayInvoice(invoice)}
                          >
                            <CreditCardIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Pay
                          </Button>
                        )}
                      </Box>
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
