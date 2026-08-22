import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import MailIcon from "@mui/icons-material/Mail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { useState } from "react";
import { usePDFInvoiceGeneration } from "@/hooks/usePDFInvoiceGeneration";
import { useAuth } from "@/contexts/AuthContext";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";

interface InvoiceDetailDialogProps {
  invoice: BillingInvoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecordPayment?: (invoice: BillingInvoice) => void;
}

export function InvoiceDetailDialog({
  invoice,
  open,
  onOpenChange,
  onRecordPayment,
}: InvoiceDetailDialogProps) {
  const { generatePDF, generateAndEmailPDF } = usePDFInvoiceGeneration();
  const { profile } = useAuth();
  const [recipientEmail, setRecipientEmail] = useState(profile?.email ?? "");

  if (!invoice) return null;

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim());

  const handleDownloadPDF = () => {
    generatePDF.mutate(invoice.id);
  };

  const handleSendEmail = () => {
    if (!isValidEmail || generateAndEmailPDF.isPending) return;
    generateAndEmailPDF.mutate({
      invoiceId: invoice.id,
      email: recipientEmail.trim(),
    });
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive"> = {
    draft: "secondary",
    pending: "default",
    paid: "default",
    overdue: "destructive",
    cancelled: "secondary",
  };

  const balance = invoice.total_amount - (invoice.paid_amount || 0);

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
                {format(new Date(invoice.created_at), "MMM d, yyyy")}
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
                {formatDbDate(invoice.billing_period_start, "MMM d")} -{" "}
                {formatDbDate(invoice.billing_period_end, "MMM d, yyyy")}
              </Box>
            </div>
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="h4" sx={{ fontWeight: 500 }}>Items</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>Base Subscription</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Monthly plan</Box>
                </Box>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {new Intl.NumberFormat("en-KE", {
                    style: "currency",
                    currency: "KES",
                  }).format(invoice.base_amount || invoice.total_amount || 0)}
                </Box>
              </Box>

              {(invoice.usage_charges || 0) > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Usage Charges</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overage fees</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.usage_charges || 0)}
                  </Box>
                </Box>
              )}

              {(invoice.addon_charges || 0) > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Add-on Services</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Additional features</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.addon_charges || 0)}
                  </Box>
                </Box>
              )}

              {(invoice.discount_amount || 0) > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider', color: 'success.main' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Discount</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Promotional discount</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    -{new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.discount_amount || 0)}
                  </Box>
                </Box>
              )}

              {(invoice.tax_amount || 0) > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Tax (16% VAT)</Box>
                  </Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.tax_amount || 0)}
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
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(invoice.subtotal || invoice.total_amount)}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 700 }}>
              <p>Total</p>
              <p>
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(invoice.total_amount)}
              </p>
            </Box>
            {invoice.paid_amount > 0 && (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', color: 'success.main' }}>
                  <p>Paid</p>
                  <p>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(invoice.paid_amount)}
                  </p>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 700 }}>
                  <p>Balance Due</p>
                  <p>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(balance)}
                  </p>
                </Box>
              </>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="label" htmlFor="invoice-email-recipient" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Email recipient
            </Box>
            <Input
              id="invoice-email-recipient"
              type="email"
              placeholder="billing@example.com"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              disabled={generateAndEmailPDF.isPending}
            />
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
              disabled={!isValidEmail || generateAndEmailPDF.isPending}
            >
              <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {generateAndEmailPDF.isPending ? "Sending..." : "Send Email"}
            </Button>
            {balance > 0 && onRecordPayment && (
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
