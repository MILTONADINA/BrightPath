import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatCurrency } from "@/lib/utils";

interface UnmatchedPayment {
  id: string;
  status?: string;
  amount?: string;
  currency?: string | null;
  receipt_number?: string;
  payment_reference?: string | null;
  students?: { first_name?: string; last_name?: string; admission_number?: string } | null;
  invoices?: { invoice_number?: string } | null;
}

interface UnmatchedPaymentsPanelProps {
  payments: UnmatchedPayment[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

/**
 * Read-only view of pending M-Pesa payments. The receipt-entry/reconcile
 * action was removed with the FR-028 disposition of
 * POST /finance/payments/:id/reconcile: provider reconciliation is list C
 * disabled (BP-PAYMENT-RECONCILE-001), and a manual settlement fact cannot
 * impersonate an M-Pesa receipt (FR-021, BP-BLUEPRINT-0259). Rows stay visible
 * with whatever receipt reference the server already holds.
 */
export function UnmatchedPaymentsPanel({
  payments,
  isLoading,
  isError,
  onRetry,
}: UnmatchedPaymentsPanelProps) {
  return (
    <div>
      <Box component="h3" sx={{ fontWeight: 500, mb: 1.5 }}>
        Pending M-Pesa Payments ({payments?.length || 0})
      </Box>
      {isLoading ? (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", py: 4 }}>
          <LoadingSpinner />
        </Box>
      ) : isError ? (
        <Box sx={{ textAlign: "center", py: 4, color: "error.main" }}>
          <ErrorOutlineIcon sx={{ height: 48, width: 48, mx: "auto", mb: 1 }} />
          <p>
            Couldn't load pending M-Pesa payments. This is a load error, not a
            clean reconciliation &mdash; please retry.
          </p>
          <Button variant="outline" size="sm" sx={{ mt: 1 }} onClick={onRetry}>
            Retry
          </Button>
        </Box>
      ) : payments && payments.length > 0 ? (
        <Box sx={{ border: 1, borderColor: "divider", borderRadius: "8px" }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment Ref</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>M-Pesa Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => {
                const studentName =
                  [payment.students?.first_name, payment.students?.last_name]
                    .filter(Boolean)
                    .join(" ") || "N/A";
                const admissionNumber = payment.students?.admission_number || "";
                const invoiceNumber = payment.invoices?.invoice_number || "N/A";
                const displayRef =
                  payment.receipt_number || payment.id.substring(0, 8).toUpperCase();
                const transactionRef = payment.payment_reference;

                return (
                  <TableRow key={payment.id}>
                    <TableCell sx={{ fontFamily: "monospace", fontSize: "0.875rem" }}>
                      {displayRef}
                    </TableCell>
                    <TableCell>
                      {studentName}
                      <br />
                      <Box component="span" sx={{ fontSize: "0.75rem", color: "text.secondary" }}>
                        {admissionNumber}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontFamily: "monospace", fontSize: "0.875rem" }}>
                      {invoiceNumber}
                    </TableCell>
                    <TableCell>
                      {payment.currency
                        ? formatCurrency(payment.amount ?? '0.00', payment.currency)
                        : "Currency unavailable"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={payment.status === "pending" ? "secondary" : "default"}>
                        {payment.status || "N/A"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {transactionRef ? (
                        <Box
                          component="span"
                          sx={{ fontFamily: "monospace", fontSize: "0.875rem", color: "success.main" }}
                        >
                          {transactionRef}
                        </Box>
                      ) : (
                        <Box component="span" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
                          Awaiting M-Pesa confirmation
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      ) : (
        <Box sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
          <CheckCircleIcon sx={{ height: 48, width: 48, mx: "auto", mb: 1, opacity: 0.5 }} />
          <p>All M-Pesa payments are reconciled</p>
        </Box>
      )}
    </div>
  );
}
