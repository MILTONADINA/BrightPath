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
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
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
                    .catch(() =>
                      console.error(
                        "[InvoiceDetail] Logger import failed, error:",
                        error
                      )
                    );
                }
              }}
              aria-label="Go back to fees"
            >
              <ArrowBackIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">{invoice.invoice_number}</h1>
              <p className="text-muted-foreground">Invoice Details</p>
            </div>
          </div>
          <div className="flex gap-2">
            {!isPaid && invoice.status !== "cancelled" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setIsPaymentDialogOpen(true)}
                >
                  <CreditCardIcon className="mr-2 h-4 w-4" />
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
                className="text-destructive hover:text-destructive"
              >
                <Ban className="mr-2 h-4 w-4" />
                Void Invoice
              </Button>
            )}
            <Button variant="outline">
              <DownloadIcon className="mr-2 h-4 w-4" />
              Download PDF
            </Button>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Invoice Details */}
          <Card className="md:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Invoice Details</CardTitle>
                <Badge variant={getStatusColor(invoice.status)}>
                  {invoice.status.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Student Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Student</p>
                  <p className="font-medium">
                    {invoice.students?.profiles?.full_name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {invoice.students?.admission_number}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Guardian</p>
                  <p className="font-medium">
                    {invoice.students?.guardian_name || "N/A"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {invoice.students?.guardian_phone || "N/A"}
                  </p>
                </div>
              </div>

              <Separator />

              {/* Invoice Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Term</p>
                  <p className="font-medium">{invoice.terms?.name || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Due Date</p>
                  <p className="font-medium">
                    {invoice.due_date
                      ? format(new Date(invoice.due_date), "MMM d, yyyy")
                      : "N/A"}
                  </p>
                </div>
              </div>

              <Separator />

              {/* Invoice Items */}
              <div>
                <p className="text-sm font-medium mb-3">Invoice Items</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.invoice_items?.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.description}</TableCell>
                        <TableCell className="text-right">
                          KES {item.amount.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-medium">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right">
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
                    <p className="text-sm text-muted-foreground">Notes</p>
                    <p className="text-sm">{invoice.notes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Payment Summary */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Payment Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      Total Amount
                    </span>
                    <span className="font-medium">
                      KES {invoice.total_amount.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      Amount Paid
                    </span>
                    <span className="font-medium text-success">
                      KES {(invoice.paid_amount || 0).toLocaleString()}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="font-medium">Balance Due</span>
                    <span
                      className={`text-xl font-bold ${
                        balance > 0 ? "text-destructive" : "text-success"
                      }`}
                    >
                      KES {balance.toLocaleString()}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment History */}
            <PaymentHistoryCard invoiceId={invoice.id} />
          </div>
        </div>
      </div>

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
