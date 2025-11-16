/**
 * Duplicate Payment Detector
 * Detects duplicate transaction codes and shows existing payment
 * Matches specification: Duplicate transaction code detection with existing payment display
 */

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";

interface DuplicatePaymentDetectorProps {
  transactionCode: string;
  paymentMethod: string;
  onDuplicateFound?: (existingPaymentId: string) => void;
}

export function DuplicatePaymentDetector({
  transactionCode,
  paymentMethod,
  onDuplicateFound,
}: DuplicatePaymentDetectorProps) {
  const navigate = useNavigate();
  const [hasChecked, setHasChecked] = useState(false);

  const { data: existingPayment, isLoading } = useQuery({
    queryKey: ["duplicate-payment", transactionCode, paymentMethod],
    queryFn: async () => {
      if (!transactionCode || !paymentMethod) return null;

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          invoice_id,
          amount,
          transaction_code,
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
        `)
        .eq("transaction_code", transactionCode)
        .eq("payment_method", paymentMethod)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!transactionCode && !!paymentMethod && transactionCode.length > 0,
  });

  useEffect(() => {
    if (existingPayment && !hasChecked) {
      setHasChecked(true);
      if (onDuplicateFound) {
        onDuplicateFound(existingPayment.id);
      }
    }
  }, [existingPayment, hasChecked, onDuplicateFound]);

  if (isLoading || !transactionCode) return null;

  if (!existingPayment) return null;

  const invoice = existingPayment.invoices as {
    invoice_number: string;
    students: {
      profiles: { full_name: string } | null;
    } | null;
  } | null;

  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertDescription className="space-y-2">
        <p className="font-medium">Duplicate Transaction Code Detected</p>
        <p className="text-sm">
          A payment with transaction code <strong>{transactionCode}</strong> already exists in the system.
        </p>
        <Card className="mt-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Existing Payment</CardTitle>
            <CardDescription className="text-xs">
              This payment was recorded on {format(new Date(existingPayment.created_at), "MMMM d, yyyy 'at' HH:mm")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount:</span>
              <span className="font-medium">{existingPayment.amount.toLocaleString()} KES</span>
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
                    <span className="font-medium">{invoice.students.profiles.full_name}</span>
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
                    import("@/lib/production-logger").then(({ prodConsole }) => {
                      prodConsole.error('[DuplicatePaymentDetector] Navigation error:', error);
                    }).catch(() => {});
                  }
                }}
                className="w-full"
              >
                <ExternalLink className="h-3 w-3 mr-2" />
                View Existing Payment
              </Button>
            </div>
          </CardContent>
        </Card>
      </AlertDescription>
    </Alert>
  );
}

