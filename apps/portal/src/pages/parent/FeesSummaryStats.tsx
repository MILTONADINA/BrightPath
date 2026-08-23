/**
 * Summary stat cards for ParentFees page
 */
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFeeAggregate, type FeeCurrencyResolution } from "@/lib/fee-currency";
import Box from "@mui/material/Box";

interface FeesSummaryStatsProps {
  totalOutstanding: number;
  totalPaid: number;
  invoiceCount: number;
  currencyResolution: FeeCurrencyResolution;
}

export function FeesSummaryStats({ totalOutstanding, totalPaid, invoiceCount, currencyResolution }: FeesSummaryStatsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Outstanding
          </CardTitle>
          <ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(totalOutstanding, currencyResolution)}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Paid
          </CardTitle>
          <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{formatFeeAggregate(totalPaid, currencyResolution)}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Invoices
          </CardTitle>
          <ReceiptIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{invoiceCount}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
