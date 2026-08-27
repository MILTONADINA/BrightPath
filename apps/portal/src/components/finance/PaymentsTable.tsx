import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useGenerateReceiptPDF, usePayments, type Payment } from "@/hooks/useFees";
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
import { useIsMobile } from "@/hooks/useMobile";
import { PaymentCard } from "./PaymentCard";
import { PaymentDetailsDialog } from "./PaymentDetailsDialog";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import { PAYMENT_METHODS } from "@/lib/constants/finance";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";
import { PaymentContinuationControls } from "./PaymentContinuationControls";

interface PaymentsTableProps {
  searchQuery: string;
}

export default function PaymentsTable({ searchQuery }: PaymentsTableProps) {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const generateReceiptPDF = useGenerateReceiptPDF();
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);

  const {
    data: allPayments = [],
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

  // Client-side filtering
  const payments = allPayments.filter((payment) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      payment.invoices?.invoice_number?.toLowerCase().includes(searchLower) ||
      `${payment.students?.first_name} ${payment.students?.last_name}`.toLowerCase().includes(searchLower) ||
      payment.invoices?.student_id?.toLowerCase().includes(searchLower)
    );
  });

  const getMethodBadge = (method: string | null) => {
    if (!method) return <Badge variant="outline">-</Badge>;
    const label = PAYMENT_METHODS.find((m) => m.value === method)?.label || method;
    return <Badge variant="outline">{label}</Badge>;
  };

  const handleDownloadReceipt = (paymentId: string) => {
    generateReceiptPDF.mutate(
      { paymentId },
      {
        onSuccess: () => {
          toast({ title: "Success", description: "Receipt PDF generated successfully" });
        },
        onError: (error: Error) => {
          toast({ title: "Error", description: error.message || "Failed to generate receipt PDF", variant: "destructive" });
        },
      }
    );
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading payments...</Box>;
  }
  if (isError) {
    return <ErrorState error={error} retry={() => { void refetch(); }} retryLabel="Retry payments" />;
  }

  const continuationControls = (
    <PaymentContinuationControls fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} loadMoreError={loadMoreError} restartFromFirstPage={restartFromFirstPage} snapshotConflict={snapshotConflict} />
  );

  // Mobile card view
  if (isMobile) {
    return (
      <>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {payments?.map((payment) => (
            <PaymentCard
              key={payment.id}
              payment={{ ...payment, currency: payment.currency ?? undefined, method: payment.payment_method || 'Unknown' }}
              onView={(id) => {
                const p = payments?.find((px) => px.id === id);
                if (p) { setSelectedPayment(p); setIsViewDialogOpen(true); }
              }}
              onDownload={(id) => handleDownloadReceipt(id)}
            />
          ))}
          {!snapshotConflict && (!payments || payments.length === 0) && (
            <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>No payments found</Box>
            </Box>
          )}
          {continuationControls}
        </Box>
        <PaymentDetailsDialog
          payment={selectedPayment}
          open={isViewDialogOpen}
          onOpenChange={setIsViewDialogOpen}
          onDownloadReceipt={handleDownloadReceipt}
        />
      </>
    );
  }

  // Desktop table view
  return (
    <>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table role="table" aria-label="Payments list">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Payment Date</TableHead>
                <TableHead scope="col">Student</TableHead>
                <TableHead scope="col">Invoice #</TableHead>
                <TableHead scope="col">Amount</TableHead>
                <TableHead scope="col">Method</TableHead>
                <TableHead scope="col">Reference</TableHead>
                <TableHead scope="col" sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments?.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>
                    {payment.payment_date ? formatDbDate(payment.payment_date, "PP") : "-"}
                  </TableCell>
                  <TableCell>
                    {payment.students?.first_name} {payment.students?.last_name}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {payment.invoices?.invoice_number}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {formatStoredFeeMoney(payment.amount, payment.currency)}
                  </TableCell>
                  <TableCell>{getMethodBadge(payment.payment_method || "")}</TableCell>
                  <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {payment.payment_reference || "-"}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="View payment"
                        onClick={() => { setSelectedPayment(payment); setIsViewDialogOpen(true); }}
                      >
                        <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Download payment receipt"
                        onClick={() => handleDownloadReceipt(payment.id)}
                      >
                        <DownloadIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
              {!snapshotConflict && payments?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    No payments found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </Box>
      {continuationControls}
      <PaymentDetailsDialog
        payment={selectedPayment}
        open={isViewDialogOpen}
        onOpenChange={setIsViewDialogOpen}
        onDownloadReceipt={handleDownloadReceipt}
      />
    </>
  );
}
