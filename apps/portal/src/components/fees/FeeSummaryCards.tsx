/**
 * Student Fee Search - Fee Summary Cards
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Box } from "@mui/material";

interface FeeSummary {
  totalInvoiced: number;
  totalPaid: number;
  totalBalance: number;
  invoiceCount: number;
  paidCount: number;
  pendingCount: number;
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
            KES {summary.totalInvoiced.toLocaleString()}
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
            KES {summary.totalPaid.toLocaleString()}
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
            KES {summary.totalBalance.toLocaleString()}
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
            {summary.totalInvoiced > 0
              ? Math.round((summary.totalPaid / summary.totalInvoiced) * 100)
              : 0}
            %
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Completion rate</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
