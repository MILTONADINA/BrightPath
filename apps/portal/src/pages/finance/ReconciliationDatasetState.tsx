import type { ReactNode } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import Box from "@mui/material/Box";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function ReconciliationSummary({
  unmatchedCount,
  unpaidCount,
}: {
  unmatchedCount: number | null;
  unpaidCount: number | null;
}) {
  const complete = unmatchedCount === 0 && unpaidCount === 0;
  return (
    <Card>
      <CardContent sx={{ py: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: "warning.main" }} />
            <Box>
              <Box sx={{ fontSize: "0.875rem", fontWeight: 500 }}>
                {unmatchedCount === null ? "Unavailable" : unmatchedCount} Unmatched Payments
              </Box>
              <Box sx={{ fontSize: "0.75rem", color: "text.secondary" }}>Require matching to invoices</Box>
            </Box>
          </Box>
          <Box>
            <Box sx={{ fontSize: "0.875rem", fontWeight: 500 }}>
              {unpaidCount === null ? "Unavailable" : unpaidCount} Unpaid Invoices
            </Box>
            <Box sx={{ fontSize: "0.75rem", color: "text.secondary" }}>Outstanding balances</Box>
          </Box>
          {complete && (
            <Badge variant="default" sx={{ bgcolor: "success.main" }}>
              <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> All Reconciled
            </Badge>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

interface ReconciliationDatasetStateProps {
  children: ReactNode;
  empty: boolean;
  emptyMessage: string;
  error: unknown;
  errorMessage: string;
  onRetry: () => void;
  retryLabel: string;
}

export function ReconciliationDatasetState({
  children,
  empty,
  emptyMessage,
  error,
  errorMessage,
  onRetry,
  retryLabel,
}: ReconciliationDatasetStateProps) {
  if (error) {
    return (
      <Alert variant="destructive" role="alert">
        <WarningIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
            <Box component="span">{errorMessage}</Box>
            <Button size="sm" variant="outline" onClick={onRetry}>
              {retryLabel}
            </Button>
          </Box>
        </AlertDescription>
      </Alert>
    );
  }

  if (empty) {
    return (
      <Alert>
        <CheckCircleIcon sx={{ height: 16, width: 16, color: "success.main" }} />
        <AlertDescription>{emptyMessage}</AlertDescription>
      </Alert>
    );
  }

  return children;
}
