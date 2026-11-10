import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import BusinessIcon from "@mui/icons-material/Business";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { BillingInvoice, Organization } from "@/types/common";
import { Box, TableCell } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatSubscriptionMoney } from "@/lib/subscription-currency";
import { invoiceTaxLabel, type TaxCaptionSource } from "@/lib/invoice-tax-label";
import { compareExactMoney, negateExactMoney } from "@/lib/exact-money";

type CurrencyBillingInvoice = BillingInvoice &
  TaxCaptionSource & { currency?: string | null };

interface InvoicePreviewDialogProps {
  invoice: CurrencyBillingInvoice;
  organization: Organization;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm?: () => void;
}

export function InvoicePreviewDialog({
  invoice,
  organization,
  open,
  onOpenChange,
  onConfirm,
}: InvoicePreviewDialogProps) {
  if (!invoice) return null;

  const formatInvoiceMoney = (amount: unknown) =>
    formatSubscriptionMoney(amount, invoice.currency);
  const isPositive = (amount: unknown) => compareExactMoney(amount, "0.00") === 1;
  const taxLabel = invoiceTaxLabel(invoice);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '3xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Invoice Preview</DialogTitle>
        </DialogHeader>

        {/* Invoice Document */}
        <Box sx={{ p: 4, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper', color: 'text.primary' }}>
          {/* Header */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
            <div>
              <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>INVOICE</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                #{invoice.invoice_number}
              </Box>
            </div>
            <Box sx={{ textAlign: 'right' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <BusinessIcon sx={{ height: 20, width: 20 }} />
                <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                  {organization?.name || "Your Organization"}
                </Box>
              </Box>
              {organization?.billing_contact_email && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <MailIcon sx={{ height: 16, width: 16 }} />
                  {organization.billing_contact_email}
                </Box>
              )}
              {organization?.billing_contact_phone && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <PhoneIcon sx={{ height: 16, width: 16 }} />
                  {organization.billing_contact_phone}
                </Box>
              )}
            </Box>
          </Box>

          <Separator sx={{ my: 3 }} />

          {/* Invoice Details */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4, mb: 4 }}>
            <div>
              <Box component="h3" sx={{ fontWeight: 600, mb: 1 }}>Bill To:</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                {invoice.tenant_name || "Client Name"}
              </Box>
            </div>
            <div>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Invoice Date:</Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>
                    {format(new Date(invoice.created_at || new Date()), "MMM d, yyyy")}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Due Date:</Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>
                    {invoice.due_date
                      ? formatDbDate(invoice.due_date, "MMM d, yyyy")
                      : format(new Date(), "MMM d, yyyy")}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Billing Period:</Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>
                    {invoice.billing_period_start ? formatDbDate(invoice.billing_period_start, "MMM d") : "—"} -{" "}
                    {invoice.billing_period_end ? formatDbDate(invoice.billing_period_end, "MMM d, yyyy") : "—"}
                  </Box>
                </Box>
              </Box>
            </div>
          </Box>

          {/* Line Items */}
          <Box sx={{ mb: 4 }}>
            <Box component="table" sx={{ width: '100%' }} role="table" aria-label="Invoice line items">
              <Box component="caption" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap' }}>
                Invoice line items showing descriptions and amounts for {invoice.invoice_number}
              </Box>
              <Box component="thead" sx={{ borderBottom: '2px solid' }}>
                <tr>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1 }} scope="col" id="description-header">Description</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'right', py: 1 }} scope="col" id="amount-header">Amount</TableCell>
                </tr>
              </Box>
              <tbody>
                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                  <TableCell component="th" sx={{ py: 1.5, textAlign: 'left', fontWeight: 400 }} scope="row" headers="description-header" aria-label="Subscription plan item">
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>
                        {invoice.plan_name || "Subscription Plan"}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Monthly subscription</Box>
                    </div>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right', py: 1.5 }} headers="amount-header">
                    {formatInvoiceMoney(invoice.base_amount ?? invoice.total_amount)}
                  </TableCell>
                </Box>

                {isPositive(invoice.usage_charges) && (
                  <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <TableCell component="th" sx={{ py: 1.5, textAlign: 'left', fontWeight: 400 }} scope="row" headers="description-header" aria-label="Usage charges item">
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Usage Charges</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Overage fees for additional resources
                        </Box>
                      </div>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', py: 1.5 }} headers="amount-header">
                    {formatInvoiceMoney(invoice.usage_charges)}
                  </TableCell>
                  </Box>
                )}

                {isPositive(invoice.addon_charges) && (
                  <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <TableCell component="th" sx={{ py: 1.5, textAlign: 'left', fontWeight: 400 }} scope="row" headers="description-header" aria-label="Add-on services item">
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Add-on Services</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Additional features and services
                        </Box>
                      </div>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', py: 1.5 }} headers="amount-header">
                    {formatInvoiceMoney(invoice.addon_charges)}
                  </TableCell>
                  </Box>
                )}

                {isPositive(invoice.discount_amount) && (
                  <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider', color: 'success.main' }}>
                    <TableCell component="th" sx={{ py: 1.5, textAlign: 'left', fontWeight: 400 }} scope="row" headers="description-header" aria-label="Discount item">
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>Discount</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem' }}>Promotional discount applied</Box>
                      </div>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', py: 1.5 }} headers="amount-header">
                      {formatInvoiceMoney(negateExactMoney(invoice.discount_amount))}
                    </TableCell>
                  </Box>
                )}

                {isPositive(invoice.tax_amount) && (
                  <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <TableCell sx={{ py: 1.5 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{taxLabel}</Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', py: 1.5 }}>
                      {formatInvoiceMoney(invoice.tax_amount)}
                    </TableCell>
                  </Box>
                )}
              </tbody>
              <Box component="tfoot" sx={{ borderTop: '2px solid' }}>
                <tr>
                  <TableCell sx={{ py: 2, textAlign: 'right', fontWeight: 600, fontSize: '1.125rem' }}>
                    Total Amount Due:
                  </TableCell>
                  <TableCell sx={{ py: 2, textAlign: 'right', fontWeight: 700, fontSize: '1.5rem', color: 'primary.main' }}>
                    {formatInvoiceMoney(invoice.total_amount)}
                  </TableCell>
                </tr>
              </Box>
            </Box>
          </Box>

          {/* Payment Instructions */}
          <Box sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 2 }}>
            <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Payment Instructions</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Please make payment within the due date to avoid service interruption.
              Payment can be made via M-Pesa, bank transfer, or credit card.
            </Box>
          </Box>

          {/* Footer */}
          <Box sx={{ mt: 4, pt: 2, borderTop: 1, borderColor: 'divider', textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary' }}>
            <p>Thank you for your business!</p>
            <Box component="p" sx={{ mt: 0.5 }}>
              For questions about this invoice, please contact our billing team.
            </Box>
          </Box>
        </Box>

        {/* Actions */}
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close Preview
          </Button>
          {onConfirm && (
            <Button onClick={onConfirm}>
              Confirm &amp; Generate Invoice
            </Button>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
