import AddIcon from "@mui/icons-material/Add";
import BlockIcon from "@mui/icons-material/Block";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import ReceiptIcon from "@mui/icons-material/Receipt";
import RefreshIcon from "@mui/icons-material/Refresh";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { usePayments } from "@/hooks/useFinance";
import Box from "@mui/material/Box";
import { visuallyHidden } from "@mui/utils";
import { RecentReconciledTable } from "./RecentReconciledTable";
import { UnmatchedPaymentsPanel } from "./UnmatchedPaymentsPanel";
import { PaymentContinuationControls } from "@/components/finance/PaymentContinuationControls";

/**
 * Payments & receipts.
 *
 * The M-Pesa reconcile action was removed with the FR-028 disposition of
 * POST /finance/payments/:id/reconcile (provider reconciliation is list C
 * disabled, BP-PAYMENT-RECONCILE-001): the backend route is going away, so the
 * portal must not offer a receipt-entry write that can only be refused. The
 * read views — pending M-Pesa payments and recently reconciled payments —
 * remain on the page.
 */
const PaymentsReceipts = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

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

  const handleRecordPayment = () => {
    void navigate("/finance/invoices"); // navigate result is handled by the router
    toast.info("Select an invoice to record payment");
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
                M-Pesa Payments
              </CardTitle>
              <CardDescription>Pending and recently reconciled mobile money payments</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" sx={{ width: '100%' }} onClick={handleRefresh}>
                <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Refresh M-Pesa payments
              </Button>
            </CardContent>
          </Card>
        </Box>
      </section>

      <section aria-labelledby="mpesa-payments-heading">
        <Box component="h2" id="mpesa-payments-heading" sx={{ fontSize: '1.25rem', fontWeight: 600, mb: 1.5 }}>
          M-Pesa payments
        </Box>
        <Alert severity="info" icon={<BlockIcon />} sx={{ mb: 2 }}>
          <AlertTitle>M-Pesa reconciliation is not part of this release</AlertTitle>
          Provider reconciliation is disabled for this release, so pending M-Pesa payments and
          recently reconciled payments are shown read-only. Recording an M-Pesa receipt here is
          not available.
        </Alert>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {!unmatchedSnapshotConflict && <UnmatchedPaymentsPanel
            payments={unmatchedPayments}
            isLoading={isLoadingUnmatched}
            isError={isUnmatchedError}
            onRetry={() => { void refetchUnmatched(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}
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
      </section>
    </Box>
  );
};

export default PaymentsReceipts;
