import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { PaymentHistoryCard } from "@/components/fees/PaymentHistoryCard";
import Box from "@mui/material/Box";
import { compareExactMoney } from '@/lib/exact-money';
import { formatStoredFeeMoney } from '@/lib/fee-currency';

interface InvoicePaymentSummaryProps {
  invoiceId: string;
  totalAmount: string;
  paidAmount: string;
  balance: string;
  currency?: string | null;
}

export function InvoicePaymentSummary({ invoiceId, totalAmount, paidAmount, balance, currency }: InvoicePaymentSummaryProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Payment Summary</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Total Amount
              </Box>
              <Box component="span" sx={{ fontWeight: 500 }}>
                {formatStoredFeeMoney(totalAmount, currency)}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Amount Paid
              </Box>
              <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>
                {formatStoredFeeMoney(paidAmount, currency)}
              </Box>
            </Box>
            <Separator />
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontWeight: 500 }}>Balance Due</Box>
              <Box
                component="span"
                sx={{ fontSize: '1.25rem', fontWeight: 700, color: compareExactMoney(balance, '0.00') === 1 ? 'error.main' : 'success.main' }}
              >
                {formatStoredFeeMoney(balance, currency)}
              </Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Payment History */}
      <PaymentHistoryCard invoiceId={invoiceId} />
    </Box>
  );
}
