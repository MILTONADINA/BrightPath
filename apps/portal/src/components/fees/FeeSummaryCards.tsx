/**
 * Student Fee Search - Fee Summary Cards
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Box } from "@mui/material";
import { formatFeeAggregate, type FeeCurrencyResolution } from "@/lib/fee-currency";
import { exactMoneyRatioPercent } from "@/lib/exact-money";

interface FeeSummary {
  totalInvoiced: string;
  totalPaid: string;
  totalBalance: string;
  invoiceCount: number;
  paidCount: number;
  pendingCount: number;
  currencyResolution: FeeCurrencyResolution;
}

interface FeeSummaryCardsProps {
  summary: FeeSummary;
}

export function FeeSummaryCards({ summary }: FeeSummaryCardsProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            Total Invoiced
          </Box>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatFeeAggregate(summary.totalInvoiced, summary.currencyResolution)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {summary.invoiceCount} invoice(s)
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
            <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
            Total Paid
          </Box>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
            {formatFeeAggregate(summary.totalPaid, summary.currencyResolution)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {summary.paidCount} paid
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            Balance Due
          </Box>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
            {formatFeeAggregate(summary.totalBalance, summary.currencyResolution)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {summary.pendingCount} pending
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payment Rate</Box>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {summary.currencyResolution.kind === "single"
              ? Math.round(exactMoneyRatioPercent(summary.totalPaid, summary.totalInvoiced) ?? 0) // justified: rounds a dimensionless display percentage, not money
              : summary.currencyResolution.kind === "empty" ? 0 : "—"}
            {summary.currencyResolution.kind === "single" || summary.currencyResolution.kind === "empty" ? "%" : ""}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Completion rate</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
