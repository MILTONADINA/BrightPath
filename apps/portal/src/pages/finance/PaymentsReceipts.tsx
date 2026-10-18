import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import ReceiptIcon from "@mui/icons-material/Receipt";
import RefreshIcon from "@mui/icons-material/Refresh";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { usePayments, useReconcilePayment } from "@/hooks/useFinance";
import Box from "@mui/material/Box";
import { visuallyHidden } from "@mui/utils";
import { RecentReconciledTable } from "./RecentReconciledTable";
import { UnmatchedPaymentsPanel } from "./UnmatchedPaymentsPanel";
import { PaymentContinuationControls } from "@/components/finance/PaymentContinuationControls";

const PaymentsReceipts = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showReconcileDialog, setShowReconcileDialog] = useState(false);
  const [receiptNumbers, setReceiptNumbers] = useState<Record<string, string>>({});
  const [isReconciling, setIsReconciling] = useState(false);

  // Fetch unmatched M-Pesa payments (status 'pending'; the payments DTO has no 'processing' status)
  const {
    data: unmatchedPayments,
    isLoading: isLoadingUnmatched,
    isError: isUnmatchedError,
    refetch: refetchUnmatched,
    hasNextPage: hasMoreUnmatched,
    fetchNextPage: fetchMoreUnmatched,
    isFetchingNextPage: isLoadingMoreUnmatched,
    loadMoreError: unmatchedLoadMoreError,
    restartFromFirstPage: restartUnmatchedFromFirstPage,
    snapshotConflict: unmatchedSnapshotConflict,
  } = usePayments({
    status: 'pending',
    method: 'mpesa'
  });

  // Fetch recent completed M-Pesa payments for verification
  // Since we don't have limit in backend yet, we slice here.
  const {
    data: recentPaymentsData,
    isError: isRecentError,
    refetch: refetchRecent,
  } = usePayments({
    status: 'completed',
    method: 'mpesa',
    limit: 10,
  });
  const recentPayments = recentPaymentsData?.slice(0, 10) || [];

  const reconcileMutation = useReconcilePayment();

  const handleRecordPayment = () => {
    void navigate("/finance/invoices"); // navigate result is handled by the router
    toast.info("Select an invoice to record payment");
  };

  const handleReconcileMpesa = () => {
    setShowReconcileDialog(true);
  };

  const handleManualReconcile = async (paymentId: string) => {
    const receiptNumber = receiptNumbers[paymentId]?.trim();
    if (!receiptNumber) {
      toast.error("Please enter M-Pesa receipt number");
      return;
    }

    setIsReconciling(true);
    try {
      await reconcileMutation.mutateAsync({
        paymentId,
        receiptNumber,
      });
      // Clear input after success
      setReceiptNumbers((prev) => {
        const updated = { ...prev };
        delete updated[paymentId];
        return updated;
      });
    } catch {
      // useReconcilePayment onError already toasts the failure
    } finally {
      setIsReconciling(false);
    }
  };

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["payments"] }); // invalidateQueries does not reject by default
    toast.success("Refreshed payment data");
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Payments &amp; Receipts</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Record payments and generate receipts
          </Box>
        </div>
        <Button onClick={handleRecordPayment}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Record Payment
        </Button>
      </Box>

      <section aria-labelledby="payment-options-heading">
        <Box component="h2" id="payment-options-heading" sx={visuallyHidden}>Payment Options</Box>
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ReceiptIcon sx={{ height: 20, width: 20 }} />
                Manual Payment
              </CardTitle>
              <CardDescription>Record cash or bank payment</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" sx={{ width: '100%' }} onClick={handleRecordPayment}>
                Record Payment
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SmartphoneIcon sx={{ height: 20, width: 20 }} />
                M-Pesa Reconciliation
              </CardTitle>
              <CardDescription>Match mobile money transactions</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" sx={{ width: '100%' }} onClick={handleReconcileMpesa}>
                Reconcile M-Pesa
              </Button>
            </CardContent>
          </Card>
        </Box>
      </section>

      {/* M-Pesa Reconciliation Dialog */}
      <Dialog open={showReconcileDialog} onOpenChange={setShowReconcileDialog}>
        <DialogContent sx={{ maxWidth: { sm: '900px' }, maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>M-Pesa Reconciliation</DialogTitle>
            <DialogDescription>
              Match M-Pesa transactions with pending payments. Enter M-Pesa receipt numbers to reconcile payments.
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            {/* Unmatched Payments */}
            {!unmatchedSnapshotConflict && <UnmatchedPaymentsPanel
              payments={unmatchedPayments}
              isLoading={isLoadingUnmatched}
              isError={isUnmatchedError}
              onRetry={() => { void refetchUnmatched(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}
              receiptNumbers={receiptNumbers}
              onReceiptChange={(id, value) =>
                setReceiptNumbers((prev) => ({ ...prev, [id]: value }))
              }
              onReconcile={(a0) => { void handleManualReconcile(a0); /* handleManualReconcile swallows the rejection; useReconcilePayment onError toasts it */ }}
              isReconciling={isReconciling || reconcileMutation.isPending}
            />}
            {!isUnmatchedError && <PaymentContinuationControls fetchNextPage={fetchMoreUnmatched} hasNextPage={hasMoreUnmatched} isFetchingNextPage={isLoadingMoreUnmatched} loadMoreError={unmatchedLoadMoreError} loadButtonLabel="Load older pending payments" loadingButtonLabel="Loading older pending payments…" restartFromFirstPage={restartUnmatchedFromFirstPage} snapshotConflict={unmatchedSnapshotConflict} />}

            {/* Recent Reconciled Payments */}
            {isRecentError ? (
              <Box sx={{ textAlign: 'center', py: 3, color: 'error.main' }}>
                <ErrorOutlineIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 0.5 }} />
                <p>Couldn't load recently reconciled payments.</p>
                <Button variant="outline" size="sm" sx={{ mt: 1 }} onClick={() => { void refetchRecent(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}>
                  Retry
                </Button>
              </Box>
            ) : (
              <RecentReconciledTable payments={recentPayments} />
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReconcileDialog(false)}>
              Close
            </Button>
            <Button
              onClick={handleRefresh}
            >
              <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Refresh
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default PaymentsReceipts;
