import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { Box } from '@mui/material';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { FinancialReportByTerm } from '@/lib/api/financial';
import { formatFeeAggregate, resolveNamedFeeCurrency } from '@/lib/fee-currency';

export function FinancialReportSummaryCards({ data }: { data: FinancialReportByTerm }) {
  const currency = data.mixedCurrency
    ? { kind: 'mixed' as const }
    : resolveNamedFeeCurrency(data.currency);
  const money = (amount: unknown) => formatFeeAggregate(amount, currency);

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Expected</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{money(data.totalExpected)}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            {data.invoices.length} invoices
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collected</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
            {money(data.totalCollected)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            {data.collectionRate}% collection rate
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
            {money(data.totalOutstanding)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            {data.pendingCount} pending
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
            {data.overdueCount}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Invoices past due date
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
