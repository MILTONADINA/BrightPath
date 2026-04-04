/**
 * M-Pesa Payment Status Display
 * Shows payment status after STK push initiation
 */

import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

interface PaymentStatus {
  status: string;
  transaction_ref?: string;
}

interface MpesaPaymentStatusProps {
  paymentStatus: PaymentStatus | undefined;
  isCheckingStatus: boolean;
  lastPaymentId: string;
  phoneNumber: string;
}

export function MpesaPaymentStatusDisplay({ paymentStatus, isCheckingStatus, lastPaymentId, phoneNumber }: MpesaPaymentStatusProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
      {/* Prominent "Check your phone" section */}
      <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {paymentStatus?.status === "completed" ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 80, height: 80, borderRadius: '50%', bgcolor: 'success.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircleIcon sx={{ height: 48, width: 48, color: 'success.dark' }} />
            </Box>
            <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600, color: 'success.dark' }}>Payment Successful!</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Your invoice has been updated.</Box>
          </Box>
        ) : paymentStatus?.status === "failed" ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 80, height: 80, borderRadius: '50%', bgcolor: 'error.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ErrorIcon sx={{ height: 48, width: 48, color: 'error.dark' }} />
            </Box>
            <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600, color: 'error.dark' }}>Payment Failed</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Please check your phone and try again.</Box>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 80, height: 80, borderRadius: '50%', bgcolor: 'primary.light', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pulse 2s infinite' }}>
              <Box component="svg" xmlns="http://www.w3.org/2000/svg" sx={{ height: 48, width: 48 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </Box>
            </Box>
            <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Check Your Phone</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Waiting for payment. An M-Pesa prompt has been sent to
            </Box>
            <Badge variant="outline" sx={{ fontSize: '1.125rem', px: 2, py: 1, fontFamily: 'monospace' }}>
              {phoneNumber ?
                `${phoneNumber.slice(0, 4)}****${phoneNumber.slice(-3)}` :
                "Your phone"
              }
            </Badge>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Enter your M-Pesa PIN to complete the payment
            </Box>
          </Box>
        )}
      </Box>

      {/* Status indicator */}
      {paymentStatus?.status !== "completed" && paymentStatus?.status !== "failed" && (
        <Alert sx={{ bgcolor: 'warning.light', borderColor: 'warning.main' }}>
          <CircularProgress sx={{ height: 16, width: 16, color: 'warning.dark' }} />
          <AlertDescription>
            {isCheckingStatus ?
              "Checking payment status..." :
              paymentStatus?.status === "pending" ? "Payment pending. Waiting for M-Pesa confirmation..." :
              "Waiting for M-Pesa confirmation..."
            }
          </AlertDescription>
        </Alert>
      )}

      {paymentStatus && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'action.hover', p: 1.5, borderRadius: 2 }} data-testid="payment-status">
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Status:</Box>
            <Badge variant={
              paymentStatus.status === "completed" ? "default" :
              paymentStatus.status === "failed" ? "destructive" : "secondary"
            }>
              {paymentStatus.status}
            </Badge>
          </Box>
          {lastPaymentId && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payment ID:</Box>
              <Box component="span" sx={{ fontSize: '0.875rem', fontFamily: 'monospace' }}>{lastPaymentId.slice(0, 8)}...</Box>
            </Box>
          )}
          {paymentStatus.transaction_ref && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Transaction:</Box>
              <Box component="span" sx={{ fontSize: '0.875rem', fontFamily: 'monospace' }}>{paymentStatus.transaction_ref}</Box>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
