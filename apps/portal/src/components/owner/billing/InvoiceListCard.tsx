import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { useState } from "react";
import { InvoiceDetailDialog } from "./InvoiceDetailDialog";
import { RecordPaymentDialog } from "./RecordPaymentDialog";
import { MpesaSubscriptionPaymentDialog } from "./MpesaSubscriptionPaymentDialog";
import { usePDFInvoiceGeneration } from "@/hooks/usePDFInvoiceGeneration";
import { BillingInvoice } from "@/types/common";
import {
  invoiceAmount,
  invoicePaid,
  periodTimestamp,
  safeDate,
} from "./billing-invoice-fields";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";

type CurrencyBillingInvoice = BillingInvoice & { currency?: string | null };

const invoiceCurrency = (invoice: CurrencyBillingInvoice): string =>
  invoice.currency?.trim().toUpperCase() || "USD";

const formatInvoiceAmount = (invoice: CurrencyBillingInvoice, amount: number): string =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: invoiceCurrency(invoice),
    currencyDisplay: "code",
  }).format(amount);

export function InvoiceListCard({ invoices }: { invoices: CurrencyBillingInvoice[] }) {
  const [selectedInvoice, setSelectedInvoice] = useState<CurrencyBillingInvoice | null>(null);
  const [paymentDialogInvoice, setPaymentDialogInvoice] = useState<CurrencyBillingInvoice | null>(null);
  const [mpesaDialogInvoice, setMpesaDialogInvoice] = useState<CurrencyBillingInvoice | null>(null);
  const { generatePDF } = usePDFInvoiceGeneration();

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      paid: "default",
      pending: "secondary",
      overdue: "destructive",
      cancelled: "outline",
    };
    return <Badge variant={variants[status] || "secondary"}>{status}</Badge>;
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Subscription Invoices</CardTitle>
              <CardDescription>Manage billing invoices and payments</CardDescription>
            </div>
            <DescriptionIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'text.secondary' }} />
          </Box>
        </CardHeader>

        <CardContent>
          <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflowX: 'auto' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead sx={{ fontSize: { sm: '0.875rem' } }}>Invoice #</TableHead>
                  <TableHead sx={{ fontSize: { sm: '0.875rem' } }}>Period</TableHead>
                  <TableHead sx={{ fontSize: { sm: '0.875rem' } }}>Amount</TableHead>
                  <TableHead sx={{ fontSize: { sm: '0.875rem' } }}>Paid</TableHead>
                  <TableHead sx={{ fontSize: { sm: '0.875rem' } }}>Status</TableHead>
                  <TableHead sx={{ fontSize: { sm: '0.875rem' } }}>Due Date</TableHead>
                  <TableHead sx={{ textAlign: 'right', fontSize: { sm: '0.875rem' } }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ textAlign: 'center', color: 'text.secondary', fontSize: { sm: '0.875rem' }, py: { sm: 3 } }}>
                      No invoices found
                    </TableCell>
                  </TableRow>
                ) : (
                  invoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell sx={{ fontWeight: 500, fontSize: { sm: '0.875rem' } }}>{invoice.invoice_number}</TableCell>
                      <TableCell>
                        {/* R69: subscription invoices carry no billing_period_*
                            — new Date(undefined) threw an Invalid-Date RangeError
                            and crashed the tab. Format defensively (— when absent). */}
                        <Box sx={{ fontSize: { sm: '0.875rem' } }}>
                          {invoice.billing_period_start && invoice.billing_period_end
                            ? `${safeDate(periodTimestamp(invoice), (d) => format(d, "MMM dd"))} - ${safeDate(invoice.billing_period_end, (d) => format(d, "MMM dd, yyyy"))}`
                            : safeDate(invoice.due_date, (d) => format(d, "MMM yyyy"))}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: { sm: '0.875rem' } }}>{formatInvoiceAmount(invoice, invoiceAmount(invoice))}</TableCell>
                      <TableCell sx={{ fontSize: { sm: '0.875rem' } }}>{formatInvoiceAmount(invoice, invoicePaid(invoice))}</TableCell>
                      <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                      <TableCell sx={{ fontSize: { sm: '0.875rem' } }}>
                        {invoice.due_date ? formatDbDate(invoice.due_date, "MMM dd, yyyy") : "-"}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.75 } }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedInvoice(invoice)}
                            title="View Details"
                            sx={{ minWidth: { sm: '40px' }, minHeight: { sm: '40px' } }}
                          >
                            <VisibilityIcon sx={{ height: { md: 16 }, width: { md: 16 } }} />
                          </Button>
                          {invoice.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPaymentDialogInvoice(invoice)}
                                title="Record Payment"
                                sx={{ minWidth: { sm: '40px' }, minHeight: { sm: '40px' } }}
                              >
                                <AttachMoneyIcon sx={{ height: { md: 16 }, width: { md: 16 } }} />
                              </Button>
                              {invoiceCurrency(invoice) === "KES" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setMpesaDialogInvoice(invoice)}
                                  title="Pay with M-Pesa"
                                  sx={{ minWidth: { sm: '40px' }, minHeight: { sm: '40px' } }}
                                >
                                  <SmartphoneIcon sx={{ height: { md: 16 }, width: { md: 16 } }} />
                                </Button>
                              )}
                            </>
                          )}
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => generatePDF.mutate(invoice.id)}
                            disabled={generatePDF.isPending}
                            title="Download PDF"
                            sx={{ minWidth: { sm: '40px' }, minHeight: { sm: '40px' } }}
                          >
                            <DownloadIcon sx={{ height: { md: 16 }, width: { md: 16 } }} />
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>

      {selectedInvoice && (
        <InvoiceDetailDialog
          invoice={selectedInvoice}
          open={!!selectedInvoice}
          onOpenChange={(open) => !open && setSelectedInvoice(null)}
        />
      )}

      {paymentDialogInvoice && (
        <RecordPaymentDialog
          invoice={paymentDialogInvoice}
          open={!!paymentDialogInvoice}
          onOpenChange={(open) => !open && setPaymentDialogInvoice(null)}
        />
      )}

      {mpesaDialogInvoice && (
        <MpesaSubscriptionPaymentDialog
          invoice={mpesaDialogInvoice}
          open={!!mpesaDialogInvoice}
          onOpenChange={(open) => !open && setMpesaDialogInvoice(null)}
        />
      )}
    </>
  );
}
