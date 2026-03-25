import { useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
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
import { format } from "date-fns";
import { RecordPaymentDialog } from "@/components/fees/RecordPaymentDialog";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { VoidInvoiceDialog } from "@/components/fees/VoidInvoiceDialog";
import { SendInvoiceReminder } from "@/components/fees/SendInvoiceReminder";
import { PaymentHistoryCard } from "@/components/fees/PaymentHistoryCard";
import Box from "@mui/material/Box";

const InvoiceDetail = () => {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const navigate = useNavigate();
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isMpesaDialogOpen, setIsMpesaDialogOpen] = useState(false);
  const [isVoidDialogOpen, setIsVoidDialogOpen] = useState(false);

  const { data: invoice, isLoading } = useInvoice(invoiceId!);
  const { data: payments } = usePayments(invoiceId);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div>Loading...</div>
      </DashboardLayout>
    );
  }

  if (!invoice) {
    return (
      <DashboardLayout>
        <div>Invoice not found</div>
      </DashboardLayout>
    );
  }

  const balance = invoice.total_amount - (invoice.paid_amount || 0);
  const isPaid = invoice.status === "paid";

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "default";
      case "pending":
        return "secondary";
      case "overdue":
        return "destructive";
      case "cancelled":
        return "secondary";
      default:
        return "secondary";
    }
  };

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                try {
                  navigate("/fees");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[InvoiceDetail] Navigation error:",
                        error
                      );
                    })
                    .catch(() => {});
                }
              }}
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
            {!isPaid && invoice.status !== "cancelled" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setIsPaymentDialogOpen(true)}
                >
                  <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Record Payment
                </Button>
                <Button onClick={() => setIsMpesaDialogOpen(true)}>
                  M-Pesa Payment
                </Button>
                {balance > 0 && (
                  <SendInvoiceReminder
                    invoiceId={invoice.id}
                    studentId={invoice.student_id}
                    invoiceNumber={invoice.invoice_number}
                    balance={balance}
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
                <Ban sx={{ mr: 1, height: 16, width: 16 }} />
                Void Invoice
              </Button>
            )}
            <Button variant="outline">
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download PDF
            </Button>
          </Box>
        </Box>

        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Invoice Details */}
          <Card sx={{ gridColumn: { md: 'span 2' } }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle>Invoice Details</CardTitle>
                <Badge variant={getStatusColor(invoice.status)}>
                  {invoice.status.toUpperCase()}
                </Badge>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {/* Student Info */}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Student</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {invoice.students?.profiles?.full_name}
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

              {/* Invoice Info */}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Term</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{invoice.terms?.name || "N/A"}</Box>
                </div>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Due Date</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {invoice.due_date
                      ? format(new Date(invoice.due_date), "MMM d, yyyy")
                      : "N/A"}
                  </Box>
                </div>
              </Box>

              <Separator />

              {/* Invoice Items */}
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
                    {invoice.invoice_items?.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.description}</TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          KES {item.amount.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ fontWeight: 500 }}>
                      <TableCell>Total</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        KES {invoice.total_amount.toLocaleString()}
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

          {/* Payment Summary */}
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
                      KES {invoice.total_amount.toLocaleString()}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Amount Paid
                    </Box>
                    <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>
                      KES {(invoice.paid_amount || 0).toLocaleString()}
                    </Box>
                  </Box>
                  <Separator />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontWeight: 500 }}>Balance Due</Box>
                    <Box
                      component="span"
                      sx={{ fontSize: '1.25rem', fontWeight: 700, color: balance > 0 ? 'error.main' : 'success.main' }}
                    >
                      KES {balance.toLocaleString()}
                    </Box>
                  </Box>
                </Box>
              </CardContent>
            </Card>

            {/* Payment History */}
            <PaymentHistoryCard invoiceId={invoice.id} />
          </Box>
        </Box>
      </Box>

      <RecordPaymentDialog
        open={isPaymentDialogOpen}
        onOpenChange={setIsPaymentDialogOpen}
        invoice={invoice}
        balance={balance}
      />

      <MpesaPaymentDialog
        open={isMpesaDialogOpen}
        onOpenChange={setIsMpesaDialogOpen}
        invoice={invoice}
        balance={balance}
      />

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
