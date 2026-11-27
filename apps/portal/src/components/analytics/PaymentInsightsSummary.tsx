import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WarningIcon from '@mui/icons-material/Warning';
import Box from '@mui/material/Box';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatNumber } from '@/lib/utils/time';

interface PaymentInsightsSummaryProps {
  totalCollected: string;
  totalPending: string;
  totalOverdue: string;
  totalTransactions: number;
  collectionRate: number;
  averagePaymentTimeDays: number;
  formatCurrency: (amount: unknown) => string;
}

const summaryHeaderSx = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 0,
  pb: 1,
} as const;

export function PaymentInsightsSummary({
  totalCollected,
  totalPending,
  totalOverdue,
  totalTransactions,
  collectionRate,
  averagePaymentTimeDays,
  formatCurrency,
}: PaymentInsightsSummaryProps) {
  const rateColor = collectionRate >= 80 ? 'success.main' : 'warning.main';

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' },
      }}
    >
      <Card>
        <CardHeader sx={summaryHeaderSx}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Collected</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatCurrency(totalCollected)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            From {formatNumber(totalTransactions)} payments
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={summaryHeaderSx}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
          <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatCurrency(totalPending)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Awaiting payment
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={summaryHeaderSx}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
          <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
            {formatCurrency(totalOverdue)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Past due invoices
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={summaryHeaderSx}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collection Rate</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: rateColor }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: rateColor }}>
            {collectionRate.toFixed(1)}%
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Avg {averagePaymentTimeDays} days to pay
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
