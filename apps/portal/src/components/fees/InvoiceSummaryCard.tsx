import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/utils";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { exactMoneyRatioPercent, subtractExactMoney } from "@/lib/exact-money";

interface InvoiceSummaryCardProps {
  totalAmount: string;
  paidAmount: string;
  invoiceCount: number;
  overdueCount: number;
}

export const InvoiceSummaryCard = React.memo(function InvoiceSummaryCard({ totalAmount, paidAmount, invoiceCount, overdueCount }: InvoiceSummaryCardProps) {
  const { currency, availability } = useTenantConfig();
  const money = (amount: unknown) => availability === 'ready'
    ? formatCurrency(amount, currency.code)
    : 'Currency unavailable';
  const outstandingAmount = subtractExactMoney(totalAmount, paidAmount) ?? "0.00";
  const collectionRate = exactMoneyRatioPercent(paidAmount, totalAmount) ?? 0;

  return (
    <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2 }, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ pb: { sm: 1 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
            <AttachMoneyIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'primary.main', flexShrink: 0 }} />
            <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>Total Invoiced</Typography>
          </Box>
        </CardHeader>
        <CardContent>
          <Typography sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{money(totalAmount)}</Typography>
          <Typography sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
            {invoiceCount} invoices
          </Typography>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: { sm: 1 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
            <TrendingUpIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'success.main', flexShrink: 0 }} />
            <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>Collected</Typography>
          </Box>
        </CardHeader>
        <CardContent>
          <Typography sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
            {money(paidAmount)}
          </Typography>
          <Progress value={collectionRate} sx={{ mt: { sm: 1 }, height: { sm: 10, md: 8 } }} />
          <Typography sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
            {collectionRate.toFixed(1)}% collection rate
          </Typography>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: { sm: 1 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
            <ErrorIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'error.main', flexShrink: 0 }} />
            <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>Outstanding</Typography>
          </Box>
        </CardHeader>
        <CardContent>
          <Typography sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, color: 'error.main' }}>
            {money(outstandingAmount)}
          </Typography>
          <Typography sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
            Pending collection
          </Typography>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: { sm: 1 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
            <ErrorIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'warning.main', flexShrink: 0 }} />
            <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>Overdue</Typography>
          </Box>
        </CardHeader>
        <CardContent>
          <Typography sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>{overdueCount}</Typography>
          <Badge variant="destructive" sx={{ mt: { sm: 1 }, fontSize: { sm: '0.75rem' } }}>
            Action Required
          </Badge>
        </CardContent>
      </Card>
    </Box>
  );
});
