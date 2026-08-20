/**
 * Duplicate Payment Detector
 * Detects duplicate transaction IDs and shows existing payment
 * Matches specification: Duplicate transaction ID detection with existing payment display
 */

import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery } from "@tanstack/react-query";
import { checkDuplicatePayment } from "@/lib/api/financial";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface DuplicatePaymentDetectorProps {
  /** Transaction ID to check for duplicates (maps to transaction_id column) */
  transactionId: string;
  /** Payment method to check (maps to method column) */
  paymentMethod: string;
  onDuplicateFound?: (existingPaymentId: string) => void;
}

export function DuplicatePaymentDetector({
  transactionId,
  paymentMethod,
  onDuplicateFound,
}: DuplicatePaymentDetectorProps) {
  const navigate = useNavigate();
  const [hasChecked, setHasChecked] = useState(false);

  const { data: existingPayment, isLoading } = useQuery({
    queryKey: ["duplicate-payment", transactionId, paymentMethod],
    queryFn: () => checkDuplicatePayment(transactionId, paymentMethod),
    enabled: !!transactionId && !!paymentMethod && transactionId.length > 0,
  });

  useEffect(() => {
    if (existingPayment && !hasChecked) {
      setHasChecked(true);
      if (onDuplicateFound) {
        onDuplicateFound(existingPayment.id);
      }
    }
  }, [existingPayment, hasChecked, onDuplicateFound]);

  if (isLoading || !transactionId) return null;

  if (!existingPayment) return null;

  const invoice = existingPayment.invoices as {
    invoice_number: string;
    students: {
      profiles: { full_name: string } | null;
    } | null;
  } | null;

  return (
    <Alert variant="destructive">
      <WarningIcon sx={{ height: 16, width: 16 }} />
      <AlertDescription>
        <Box component="p" sx={{ fontWeight: 500 }}>Duplicate Transaction ID Detected</Box>
        <Box component="p" sx={{ fontSize: '0.875rem' }}>
          A payment with transaction ID <strong>{transactionId}</strong> already
          exists in the system.
        </Box>
        <Card sx={{ mt: 1 }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem' }}>Existing Payment</CardTitle>
            <CardDescription sx={{ fontSize: '0.75rem' }}>
              This payment was recorded on{" "}
              {format(
                new Date(existingPayment.created_at),
                "MMMM d, yyyy 'at' HH:mm"
              )}
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ fontSize: '0.875rem' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Amount:</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>
                {formatCurrency(
                  existingPayment.amount,
                  existingPayment.currency ?? "KES",
                )}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Status:</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{existingPayment.status}</Box>
            </Box>
            {invoice && (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Invoice:</Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>{invoice.invoice_number}</Box>
                </Box>
                {invoice.students?.profiles && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Student:</Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>
                      {invoice.students.profiles.full_name}
                    </Box>
                  </Box>
                )}
              </>
            )}
            <Box sx={{ pt: 1 }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  try {
                    navigate(`/invoice/${existingPayment.invoice_id}`);
                  } catch (error) {
                    import("@/lib/production-logger")
                      .then(({ prodConsole }) => {
                        prodConsole.error(
                          "[DuplicatePaymentDetector] Navigation error:",
                          error
                        );
                      })
                      .catch(() => {});
                  }
                }}
                sx={{ width: '100%' }}
              >
                <OpenInNewIcon sx={{ height: 12, width: 12, mr: 1 }} />
                View Existing Payment
              </Button>
            </Box>
          </CardContent>
        </Card>
      </AlertDescription>
    </Alert>
  );
}
