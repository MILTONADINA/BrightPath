import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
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
import { Box } from "@mui/material";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";
import { PaymentContinuationControls } from "@/components/finance/PaymentContinuationControls";

export function PaymentsTab() {
  const {
    data: payments,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    loadMoreError,
    restartFromFirstPage,
    snapshotConflict,
  } = usePayments();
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
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Payment History</CardTitle>
            {CLIENT_ROW_EXPORT_ADMITTED && (
              <Button
                variant="outline"
                onClick={() => setExportDialogOpen(true)}
    sx={{ width: { sm: 'auto' }, height: { md: 36 } }}
              >
                <DownloadIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Export
              </Button>
            )}
          </Box>
        </CardHeader>
      <CardContent>
        {isLoading ? (
          <div>Loading...</div>
        ) : isError ? (
          <ErrorState error={error} retry={() => { void refetch(); }} retryLabel="Retry payments" />
        ) : snapshotConflict ? null : !payments || payments.length === 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
            <CreditCardIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
            <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Payments</Box>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
              Payments will appear here once students make payments
            </Box>
          </Box>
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
                  <TableCell sx={{ fontWeight: 500 }}>
                    {payment.payment_reference}
                  </TableCell>
                  <TableCell>
                    {payment.invoices?.invoice_number || "N/A"}
                  </TableCell>
                  <TableCell>
                    {payment.students?.id ? (
                      <Button
                        variant="ghost"
                        onClick={() => { void navigate(`/students/${payment.students?.id}/details`); }}
                        sx={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500, textDecoration: 'underline', color: 'inherit', p: 0, minWidth: 'auto' }}
                      >
                        {[payment.students.first_name, payment.students.last_name].filter(Boolean).join(" ") || "N/A"}
                      </Button>
                    ) : (
                      "N/A"
                    )}
                  </TableCell>
                  <TableCell sx={{ color: 'success.main', fontWeight: 500 }}>
                    {/* INV-MONEY-001: payment.amount is denominated by this payment row, not a global KES constant. */}
                    {formatStoredFeeMoney(payment.amount, payment.currency)}
                  </TableCell>
                  <TableCell>{getMethodLabel(payment.payment_method)}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusColor(payment.status)}>
                      {payment.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {payment.payment_date
                      ? formatDbDate(payment.payment_date, "MMM d, yyyy")
                      : format(new Date(payment.created_at), "MMM d, yyyy HH:mm")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!isError && <PaymentContinuationControls fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} loadMoreError={loadMoreError} restartFromFirstPage={restartFromFirstPage} snapshotConflict={snapshotConflict} />}
      </CardContent>
    </Card>

    <PaymentExportDialog
      open={exportDialogOpen}
      onOpenChange={setExportDialogOpen}
    />
    </>
  );
}
