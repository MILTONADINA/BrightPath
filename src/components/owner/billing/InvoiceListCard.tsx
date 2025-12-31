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

export function InvoiceListCard({ invoices }: { invoices: BillingInvoice[] }) {
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoice | null>(null);
  const [paymentDialogInvoice, setPaymentDialogInvoice] = useState<BillingInvoice | null>(null);
  const [mpesaDialogInvoice, setMpesaDialogInvoice] = useState<BillingInvoice | null>(null);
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
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Subscription Invoices</CardTitle>
              <CardDescription>Manage billing invoices and payments</CardDescription>
            </div>
            <DescriptionIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 text-muted-foreground" />
          </div>
        </CardHeader>

        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-base sm:text-sm">Invoice #</TableHead>
                  <TableHead className="text-base sm:text-sm">Period</TableHead>
                  <TableHead className="text-base sm:text-sm">Amount</TableHead>
                  <TableHead className="text-base sm:text-sm">Paid</TableHead>
                  <TableHead className="text-base sm:text-sm">Status</TableHead>
                  <TableHead className="text-base sm:text-sm">Due Date</TableHead>
                  <TableHead className="text-right text-base sm:text-sm">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground text-base sm:text-sm py-8 sm:py-6">
                      No invoices found
                    </TableCell>
                  </TableRow>
                ) : (
                  invoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium text-base sm:text-sm">{invoice.invoice_number}</TableCell>
                      <TableCell>
                        <div className="text-base sm:text-sm">
                          {format(new Date(invoice.billing_period_start), "MMM dd")} -{" "}
                          {format(new Date(invoice.billing_period_end), "MMM dd, yyyy")}
                        </div>
                      </TableCell>
                      <TableCell className="text-base sm:text-sm">KES {invoice.total_amount.toLocaleString()}</TableCell>
                      <TableCell className="text-base sm:text-sm">KES {(invoice.paid_amount || 0).toLocaleString()}</TableCell>
                      <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                      <TableCell className="text-base sm:text-sm">
                        {invoice.due_date ? format(new Date(invoice.due_date), "MMM dd, yyyy") : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2 sm:gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedInvoice(invoice)}
                            title="View Details"
                            className="touch-manipulation min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px]"
                          >
                            <VisibilityIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                          </Button>
                          {invoice.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPaymentDialogInvoice(invoice)}
                                title="Record Payment"
                                className="touch-manipulation min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px]"
                              >
                                <AttachMoneyIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMpesaDialogInvoice(invoice)}
                                title="Pay with M-Pesa"
                                className="touch-manipulation min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px]"
                              >
                                <SmartphoneIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                              </Button>
                            </>
                          )}
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => generatePDF.mutate(invoice.id)}
                            disabled={generatePDF.isPending}
                            title="Download PDF"
                            className="touch-manipulation min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px]"
                          >
                            <DownloadIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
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
