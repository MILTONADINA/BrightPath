import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import RefreshIcon from "@mui/icons-material/Refresh";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  receiptNumbers: Record<string, string>;
  onReceiptChange: (id: string, value: string) => void;
  onReconcile: (id: string) => void;
  isReconciling: boolean;
}

export function UnmatchedPaymentsPanel({
  payments,
  isLoading,
  isError,
  onRetry,
  receiptNumbers,
  onReceiptChange,
  onReconcile,
  isReconciling,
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
                <TableHead>Action</TableHead>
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
                // The canonical server transition (POST /finance/payments/:id/
                // reconcile) accepts ONLY `pending` and rejects every other
                // status. A `processing` row is an STK push still in flight —
                // it is shown for visibility, but offering a Reconcile control
                // that the server will refuse would be a lie. Fail closed on a
                // missing status too.
                const isReconcilable = payment.status === "pending";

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
                      ) : !isReconcilable ? (
                        <Box component="span" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
                          Awaiting M-Pesa confirmation
                        </Box>
                      ) : (
                        <Input
                          placeholder="Enter receipt #"
                          value={receiptNumbers[payment.id] || ""}
                          onChange={(e) => onReceiptChange(payment.id, e.target.value)}
                          sx={{ width: 128 }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onReconcile(payment.id);
                          }}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      {transactionRef ? (
                        <Badge variant="outline" sx={{ color: "success.main" }}>
                          <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                          Reconciled
                        </Badge>
                      ) : !isReconcilable ? (
                        <Badge variant="outline" sx={{ color: "text.secondary" }}>
                          Not yet reconcilable
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => onReconcile(payment.id)}
                          disabled={isReconciling || !receiptNumbers[payment.id]?.trim()}
                        >
                          {isReconciling ? (
                            <>
                              <RefreshIcon
                                sx={{ height: 12, width: 12, mr: 0.5, animation: "spin 1s linear infinite" }}
                              />
                              Reconciling...
                            </>
                          ) : (
                            "Reconcile"
                          )}
                        </Button>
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
