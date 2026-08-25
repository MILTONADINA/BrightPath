import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import MailIcon from "@mui/icons-material/Mail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { usePDFInvoiceGeneration } from "@/hooks/usePDFInvoiceGeneration";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatSubscriptionMoney } from "@/lib/subscription-currency";
import { invoiceTaxLabel, type TaxCaptionSource } from "@/lib/invoice-tax-label";
import { compareExactMoney, negateExactMoney } from "@/lib/exact-money";
import {
  type BillingInvoiceLike,
  invoiceAmountOrNull,
  invoicePaid,
  invoiceOutstandingOrNull,
  safeDate,
} from "./billing-invoice-fields";

type CurrencyBillingInvoice = BillingInvoiceLike &
  TaxCaptionSource & { id: string; amount?: string; currency?: string | null };

interface InvoiceDetailDialogProps {
  invoice: CurrencyBillingInvoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecordPayment?: (invoice: CurrencyBillingInvoice) => void;
}

export function InvoiceDetailDialog({
  invoice,
  open,
  onOpenChange,
  onRecordPayment,
}: InvoiceDetailDialogProps) {
  const { generatePDF, generateAndEmailPDF } = usePDFInvoiceGeneration();

  if (!invoice) return null;

  const handleDownloadPDF = () => {
    generatePDF.mutate(invoice.id);
  };

  const handleSendEmail = () => {
    if (generateAndEmailPDF.isPending) return;
    generateAndEmailPDF.mutate({
      invoiceId: invoice.id,
      sendOperationId: crypto.randomUUID(),
    });
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive"> = {
    draft: "secondary",
    pending: "default",
    paid: "default",
    overdue: "destructive",
    cancelled: "secondary",
  };

  const total = invoiceAmountOrNull(invoice);
  const paid = invoicePaid(invoice);
  const balance = invoiceOutstandingOrNull(invoice);
  const hasDetailedItems = [
    invoice.base_amount,
    invoice.usage_charges,
    invoice.addon_charges,
    invoice.discount_amount,
    invoice.tax_amount,
    invoice.subtotal,
  ].some((value) => value !== undefined && value !== null);
  // INV-MONEY-005: the caption comes from the tax configuration stamped on THIS
  // invoice. With no snapshot the portal says "Tax" and asserts no rate and no
  // jurisdiction — it must never print a statutory rate the payer never set.
  const taxLabel = invoiceTaxLabel(invoice);
  const formatInvoiceMoney = (amount: unknown) =>
    formatSubscriptionMoney(amount, invoice.currency);
  const isPositive = (amount: unknown) => compareExactMoney(amount, "0.00") === 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <DialogTitle>Invoice Details</DialogTitle>
            <Badge variant={statusColors[invoice.status] || "default"}>
              {invoice.status}
            </Badge>
          </Box>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Invoice Number</Box>
              <Box component="p" sx={{ fontFamily: 'monospace', fontWeight: 500 }}>{invoice.invoice_number}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Issue Date</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>
                {safeDate(invoice.created_at, (date) => format(date, "MMM d, yyyy"))}
              </Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Due Date</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>
                {invoice.due_date ? formatDbDate(invoice.due_date, "MMM d, yyyy") : "N/A"}
              </Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Billing Period</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>
                {invoice.billing_period_start && invoice.billing_period_end
                  ? `${formatDbDate(invoice.billing_period_start, "MMM d")} - ${formatDbDate(invoice.billing_period_end, "MMM d, yyyy")}`
                  : "-"}
              </Box>
            </div>
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="h4" sx={{ fontWeight: 500 }}>Items</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{hasDetailedItems ? "Base Subscription" : "Subscription charge"}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{hasDetailedItems ? "Monthly plan" : "Invoice amount"}</Box>
                </Box>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {formatInvoiceMoney(hasDetailedItems ? invoice.base_amount : total ?? undefined)}
                </Box>
              </Box>

              {isPositive(invoice.usage_charges) && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Usage Charges</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overage fees</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatInvoiceMoney(invoice.usage_charges)}
                  </Box>
                </Box>
              )}

              {isPositive(invoice.addon_charges) && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Add-on Services</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Additional features</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatInvoiceMoney(invoice.addon_charges)}
                  </Box>
                </Box>
              )}

              {isPositive(invoice.discount_amount) && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider', color: 'success.main' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Discount</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Promotional discount</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatInvoiceMoney(negateExactMoney(invoice.discount_amount))}
                  </Box>
                </Box>
              )}

              {isPositive(invoice.tax_amount) && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{taxLabel}</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatInvoiceMoney(invoice.tax_amount)}
                  </Box>
                </Box>
              )}
            </Box>
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>Subtotal</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>
                {formatInvoiceMoney(invoice.subtotal ?? total ?? undefined)}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 700 }}>
              <p>Total</p>
              <p>
                {formatInvoiceMoney(total ?? undefined)}
              </p>
            </Box>
            {isPositive(paid) && (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', color: 'success.main' }}>
                  <p>Paid</p>
                  <p>
                    {formatInvoiceMoney(paid)}
                  </p>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 700 }}>
                  <p>Balance Due</p>
                  <p>
                    {formatInvoiceMoney(balance ?? undefined)}
                  </p>
                </Box>
              </>
            )}
          </Box>

          <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
            Email is sent to the organization's configured billing contact, resolved securely by the server.
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outline"
              onClick={handleDownloadPDF}
              disabled={generatePDF.isPending}
            >
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download PDF
            </Button>
            <Button
              variant="outline"
              onClick={handleSendEmail}
              disabled={generateAndEmailPDF.isPending}
            >
              <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {generateAndEmailPDF.isPending ? "Sending..." : "Send to billing contact"}
            </Button>
            {isPositive(balance) && onRecordPayment && (
              <Button onClick={() => onRecordPayment(invoice)}>
                <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Record Payment
              </Button>
            )}
          </Box>

          {invoice.notes && (
            <>
              <Separator />
              <div>
                <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Notes</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{invoice.notes}</Box>
              </div>
            </>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
