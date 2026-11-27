import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import LockIcon from "@mui/icons-material/Lock";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useOffline";
import {
  PAYMENT_OPERATIONS_PAGE_SIZE,
  classifyPaymentOperationsError,
  fetchPaymentOperationsPage,
} from "./payment-operations-api";
import { PaymentOperationsTable } from "./PaymentOperationsTable";

/**
 * Feature 75 [View: Payment operations (portal)] for finance staff.
 *
 * Read-only in release 1: every provider operation (mandate, payout, mobile
 * prompt, card tokenization) is disabled (O-19-3), so the page renders no
 * initiation control and has no enable flag. Card entry is provider-hosted
 * only; BrightPath renders no card field anywhere. The route guard is a
 * presentation control; the backend capability check is authoritative.
 */
export default function PaymentOperationsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const { isOnline } = useNetworkStatus();
  // Keyset pagination: the stack holds the cursor that opened each page.
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const cursor = cursors[cursors.length - 1] ?? null;

  const query = useQuery({
    queryKey: ["finance", "payment-operations", organizationId, cursor, PAYMENT_OPERATIONS_PAGE_SIZE],
    queryFn: () => fetchPaymentOperationsPage(organizationId as string, cursor),
    enabled: Boolean(organizationId) && isOnline,
    retry: false,
    staleTime: 0,
  });

  const failure = query.isError ? classifyPaymentOperationsError(query.error) : null;
  const page = query.data;

  if (failure?.kind === "denied" || failure?.kind === "disabled") {
    return (
      <PageFrame>
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }} data-testid="payment-operations-denied">
          <LockIcon sx={{ fontSize: 40, mb: 1 }} aria-hidden />
          <Typography variant="h6" component="h2">
            {failure.kind === "disabled"
              ? "Payment operations are not enabled for this release"
              : "You do not have access to payment operations"}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {failure.kind === "disabled"
              ? "This release does not admit provider payment operations."
              : "Ask a school administrator if you need access for this school."}
          </Typography>
        </Paper>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      {!isOnline && (
        <Alert severity="warning" icon={<CloudOffIcon />} data-testid="payment-operations-offline" sx={{ mb: 2 }}>
          You are offline. The list shows the last state loaded, and no payment
          operation can be started until you reconnect.
        </Alert>
      )}
      <Alert severity="info" data-testid="payment-operations-disabled-notice" sx={{ mb: 2 }}>
        Mandates, payouts, mobile payment prompts and card tokenization are not
        enabled in this release. They cannot be started from BrightPath.
      </Alert>
      {!organizationId ? (
        <Alert severity="info">Select a school to see its payment operations.</Alert>
      ) : failure?.kind === "error" ? (
        <Alert severity="error" data-testid="payment-operations-error">
          <AlertTitle>Payment operations could not be loaded</AlertTitle>
          Correlation id: {failure.correlationId ?? "not available"}
        </Alert>
      ) : !page ? (
        isOnline ? <LoadingSkeleton /> : null
      ) : page.items.length === 0 && cursors.length === 1 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }} data-testid="payment-operations-empty">
          <Typography variant="body1">No payment operations yet</Typography>
        </Paper>
      ) : (
        <>
          <PaymentOperationsTable items={page.items} />
          <Stack direction="row" spacing={1} sx={{ mt: 2, justifyContent: "flex-end" }}>
            <Button
              variant="outlined"
              disabled={cursors.length === 1 || query.isFetching}
              onClick={() => setCursors((stack) => stack.slice(0, -1))}
              sx={{ minHeight: 44 }}
            >
              Previous page
            </Button>
            <Button
              variant="outlined"
              disabled={!page.next_cursor || query.isFetching || !isOnline}
              onClick={() => {
                const next = page.next_cursor;
                if (next) setCursors((stack) => [...stack, next]);
              }}
              sx={{ minHeight: 44 }}
            >
              Next page
            </Button>
          </Stack>
        </>
      )}
    </PageFrame>
  );
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ maxWidth: "lg", mx: "auto", px: 2, py: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Payment operations
      </Typography>
      {children}
    </Box>
  );
}

function LoadingSkeleton() {
  return (
    <Box data-testid="payment-operations-loading" aria-busy="true" aria-label="Loading payment operations">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} variant="rectangular" height={44} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}
