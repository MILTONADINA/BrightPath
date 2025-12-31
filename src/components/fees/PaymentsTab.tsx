import { useState } from "react";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePayments } from "@/hooks/useFees";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { PaymentExportDialog } from "./PaymentExportDialog";

export function PaymentsTab() {
  const { data: payments, isLoading } = usePayments();
  const navigate = useNavigate();
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "default";
      case "pending":
        return "secondary";
      case "failed":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const getMethodLabel = (method: string) => {
    switch (method) {
      case "mpesa":
        return "M-Pesa";
      case "mtn_momo":
        return "MTN MoMo";
      case "airtel_money":
        return "Airtel Money";
      case "cash":
        return "Cash";
      case "card":
        return "Card";
      case "bank_transfer":
        return "Bank Transfer";
      default:
        return method;
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-2">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Payment History</CardTitle>
            <Button
              variant="outline"
              onClick={() => setExportDialogOpen(true)}
              className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation"
            >
              <DownloadIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Export
            </Button>
          </div>
        </CardHeader>
      <CardContent>
        {isLoading ? (
          <div>Loading...</div>
        ) : !payments || payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
            <CreditCardIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
            <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Payments</h3>
            <p className="text-base sm:text-sm text-muted-foreground">
              Payments will appear here once students make payments
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment Ref</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-medium">
                    {payment.payment_reference}
                  </TableCell>
                  <TableCell>
                    {payment.invoices?.invoice_number || "N/A"}
                  </TableCell>
                  <TableCell>
                    {payment.invoices?.students?.id ? (
                      <button
                        onClick={() => navigate(`/students/${payment.invoices.students.id}`)}
                        className="text-primary hover:underline font-medium transition-colors"
                      >
                        {payment.invoices.students.profiles?.full_name || "N/A"}
                      </button>
                    ) : (
                      payment.invoices?.students?.profiles?.full_name || "N/A"
                    )}
                  </TableCell>
                  <TableCell className="text-success font-medium">
                    KES {payment.amount.toLocaleString()}
                  </TableCell>
                  <TableCell>{getMethodLabel(payment.method)}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusColor(payment.status)}>
                      {payment.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {payment.paid_at
                      ? format(new Date(payment.paid_at), "MMM d, yyyy HH:mm")
                      : format(new Date(payment.created_at), "MMM d, yyyy HH:mm")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>

    <PaymentExportDialog
      open={exportDialogOpen}
      onOpenChange={setExportDialogOpen}
    />
    </>
  );
}
