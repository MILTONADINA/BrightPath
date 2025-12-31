/**
 * Duplicate Payment Detector
 * Detects duplicate transaction IDs and shows existing payment
 * Matches specification: Duplicate transaction ID detection with existing payment display
 */

import { useState, useEffect } from "react";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
    queryFn: async () => {
      if (!transactionId || !paymentMethod) return null;

      const { data, error } = await supabase
        .from("payments")
        .select(
          `
          id,
          invoice_id,
          amount,
          transaction_id,
          status,
          created_at,
          invoices!payments_invoice_id_fkey (
            id,
            invoice_number,
            students!invoices_student_id_fkey (
              profiles!students_profile_id_fkey (
                full_name
              )
            )
          )
        `
        )
        .eq("transaction_id", transactionId)
        .eq("method", paymentMethod)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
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
      <WarningIcon className="h-4 w-4" />
      <AlertDescription className="space-y-2">
        <p className="font-medium">Duplicate Transaction ID Detected</p>
        <p className="text-sm">
          A payment with transaction ID <strong>{transactionId}</strong> already
          exists in the system.
        </p>
        <Card className="mt-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Existing Payment</CardTitle>
            <CardDescription className="text-xs">
              This payment was recorded on{" "}
              {format(
                new Date(existingPayment.created_at),
                "MMMM d, yyyy 'at' HH:mm"
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount:</span>
              <span className="font-medium">
                {existingPayment.amount.toLocaleString()} KES
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status:</span>
              <span className="font-medium">{existingPayment.status}</span>
            </div>
            {invoice && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Invoice:</span>
                  <span className="font-medium">{invoice.invoice_number}</span>
                </div>
                {invoice.students?.profiles && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Student:</span>
                    <span className="font-medium">
                      {invoice.students.profiles.full_name}
                    </span>
                  </div>
                )}
              </>
            )}
            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  try {
                    navigate(`/finance/invoices/${existingPayment.invoice_id}`);
                  } catch (error) {
                    import("@/lib/production-logger")
                      .then(({ prodConsole }) => {
                        prodConsole.error(
                          "[DuplicatePaymentDetector] Navigation error:",
                          error
                        );
                      })
                      .catch(() =>
                        console.error(
                          "[DuplicatePaymentDetector] Logger import failed, error:",
                          error
                        )
                      );
                  }
                }}
                className="w-full"
              >
                <OpenInNewIcon className="h-3 w-3 mr-2" />
                View Existing Payment
              </Button>
            </div>
          </CardContent>
        </Card>
      </AlertDescription>
    </Alert>
  );
}
