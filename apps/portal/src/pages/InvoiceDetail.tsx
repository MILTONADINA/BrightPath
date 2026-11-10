import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import BlockIcon from "@mui/icons-material/Block";
import DownloadIcon from "@mui/icons-material/Download";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useInvoice, usePayments } from "@/hooks/useFees";
import { RecordPaymentDialog } from "@/components/fees/RecordPaymentDialog";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { VoidInvoiceDialog } from "@/components/fees/VoidInvoiceDialog";
import { SendInvoiceReminder } from "@/components/fees/SendInvoiceReminder";
import { PaymentHistoryCard } from "@/components/fees/PaymentHistoryCard";
import Box from "@mui/material/Box";
import { getInvoiceStatusColor } from "./invoiceStatusUtils";
import { InvoiceDetailLoadState } from "@/hooks/invoice-detail-state";
import { resolveInvoiceDetailState } from "@/hooks/invoice-detail-status";
import { useInvoicePdfDownload } from "@/hooks/useInvoicePdfDownload";
import { formatStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";
import { resolveInvoiceDetailMoney } from "./invoice-detail-money";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from '@/lib/exact-money';

const InvoiceDetail = () => {
  // The route is `/invoice/:id` (finance.routes.tsx) — the ONLY mount — and
  // five call sites navigate to `/invoice/${id}`. Reading `invoiceId` yielded
  // undefined, which disabled the query, so `isLoading` was false with no data
  // and EVERY invoice rendered "Invoice not found". The unit test hid it by
  // mocking useParams with the name the router never supplies.
  const { id: invoiceId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isMpesaDialogOpen, setIsMpesaDialogOpen] = useState(false);
  const [isVoidDialogOpen, setIsVoidDialogOpen] = useState(false);
  const { data: invoice, isLoading, isError, error, refetch } = useInvoice(invoiceId!);
  usePayments(invoiceId);

  const { isDownloadingPdf, handleDownloadPdf } = useInvoicePdfDownload(
    invoiceId,
    invoice?.invoice_number,
  );

  const loadState = resolveInvoiceDetailState({
    isLoading,
    isError,
    error,
    hasInvoice: !!invoice,
  });
  if (loadState !== "ready") {
    return (
      <DashboardLayout>
        <InvoiceDetailLoadState
          state={loadState}
          error={error}
          onRetry={() => { void refetch(); }}
        />
      </DashboardLayout>
    );
  }

  // INV-MONEY-001/002 + INV-VERIFY-011/013: currency is per invoice row and
  // Prisma Decimals arrive as strings; the number-only payment dialogs get
  // validated conversions rather than raw strings.
  // INV-TRUTH-002: `balance` is DERIVED here, never read from the stored
  // column — see invoice-detail-money.ts. It is null (not 0) when unreadable.
  const { balance, paymentInvoice } = resolveInvoiceDetailMoney(invoice);
  const isPaid = invoice.status === "paid";

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              variant="outline"
              size="icon"
              onClick={() => { void navigate("/finance/invoices"); }}
              aria-label="Go back to fees"
            >
              <ArrowBackIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
            </Button>
            <div>
              <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{invoice.invoice_number}</Box>
              <Box component="p" sx={{ color: 'text.secondary' }}>Invoice Details</Box>
            </div>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {!isPaid && invoice.status !== "cancelled" && balance !== null && (
              <>
                <Button variant="outline" onClick={() => setIsPaymentDialogOpen(true)}>
                  <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Record Payment
                </Button>
                <Button onClick={() => setIsMpesaDialogOpen(true)}>M-Pesa Payment</Button>
                {compareExactMoney(balance, '0.00') === 1 && (
                  <SendInvoiceReminder
                    invoiceId={invoice.id}
                    studentId={invoice.student_id}
                    invoiceNumber={invoice.invoice_number}
                    balance={balance}
                    currency={invoice.currency}
                  />
                )}
              </>
            )}
            {invoice.status !== "cancelled" && (
              <Button
                variant="outline"
                onClick={() => setIsVoidDialogOpen(true)}
                sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
              >
                <BlockIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Void Invoice
              </Button>
            )}
            {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button variant="outline" onClick={() => { void handleDownloadPdf(); }} disabled={isDownloadingPdf}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download PDF
            </Button>
            )}
          </Box>
        </Box>

        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          <Card sx={{ gridColumn: { md: 'span 2' } }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle>Invoice Details</CardTitle>
                <Badge variant={getInvoiceStatusColor(invoice.status)}>
                  {invoice.status.toUpperCase()}
                </Badge>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Student</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {[invoice.students?.first_name, invoice.students?.last_name]
                      .filter(Boolean)
                      .join(" ") || "N/A"}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {invoice.students?.admission_number}
                  </Box>
                </div>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Guardian</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {invoice.students?.guardian_name || "N/A"}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {invoice.students?.guardian_phone || "N/A"}
                  </Box>
                </div>
              </Box>

              <Separator />

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Term</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{invoice.terms?.name || "N/A"}</Box>
                </div>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Due Date</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {invoice.due_date
                      ? formatDbDate(invoice.due_date, "MMM d, yyyy")
                      : "N/A"}
                  </Box>
                </div>
              </Box>

              <Separator />

              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1.5 }}>Invoice Items</Box>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.invoiceItems?.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.description}</TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          {formatStoredFeeMoney(item.amount, invoice.currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ fontWeight: 500 }}>
                      <TableCell>Total</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {formatStoredFeeMoney(invoice.total_amount, invoice.currency)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              {invoice.notes && (
                <>
                  <Separator />
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Notes</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>{invoice.notes}</Box>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Card>
              <CardHeader>
                <CardTitle>Payment Summary</CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Total Amount
                    </Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>
                      {formatStoredFeeMoney(invoice.total_amount, invoice.currency)}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Amount Paid
                    </Box>
                    <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>
                      {formatStoredFeeMoney(invoice.amount_paid ?? 0, invoice.currency)}
                    </Box>
                  </Box>
                  <Separator />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontWeight: 500 }}>Balance Due</Box>
                    <Box
                      component="span"
                      sx={{ fontSize: '1.25rem', fontWeight: 700, color: balance === null ? 'text.secondary' : compareExactMoney(balance, '0.00') === 1 ? 'error.main' : 'success.main' }}
                    >
                      {formatStoredFeeBalance(invoice.total_amount, invoice.amount_paid, invoice.currency)}
                    </Box>
                  </Box>
                </Box>
              </CardContent>
            </Card>

            <PaymentHistoryCard invoiceId={invoice.id} />
          </Box>
        </Box>
      </Box>

      {/* An unreadable balance must not reach a dialog as 0 — that caps every
          entry at zero and blocks the payment instead of reporting the fault. */}
      {balance !== null && (
        <>
          <RecordPaymentDialog
            open={isPaymentDialogOpen}
            onOpenChange={setIsPaymentDialogOpen}
            invoice={paymentInvoice}
            balance={balance}
          />

          <MpesaPaymentDialog
            open={isMpesaDialogOpen}
            onOpenChange={setIsMpesaDialogOpen}
            invoice={paymentInvoice}
            balance={balance}
          />
        </>
      )}

      <VoidInvoiceDialog
        open={isVoidDialogOpen}
        onClose={() => setIsVoidDialogOpen(false)}
        invoiceId={invoice.id}
        invoiceNumber={invoice.invoice_number}
      />
    </DashboardLayout>
  );
};

export default InvoiceDetail;
