/**
 * Bank Accounts - Stats Cards
 * Extracted from BankAccounts.tsx for file size compliance
 */

import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import Box from "@mui/material/Box";

interface BankAccountsStatsCardsProps {
  totalBalance: number;
  accountCount: number;
  activeAccountsCount: number;
  thisMonthChange: number;
  unreconciledCount: number;
}

export function BankAccountsStatsCards({
  totalBalance,
  accountCount,
  activeAccountsCount,
  thisMonthChange,
  unreconciledCount,
}: BankAccountsStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(totalBalance)}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Across {accountCount} {accountCount === 1 ? "account" : "accounts"}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Active Accounts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{activeAccountsCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'success.main', mt: 0.5 }}>All synced</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            This Month
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={`text-2xl font-bold ${thisMonthChange >= 0 ? "text-success" : "text-destructive"}`}>
            {thisMonthChange >= 0 ? "+" : ""}{formatCurrency(thisMonthChange)}
          </p>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {thisMonthChange >= 0 ? (
              <TrendingUpIcon sx={{ height: 12, width: 12 }} />
            ) : (
              <TrendingDownIcon sx={{ height: 12, width: 12 }} />
            )}
            This month
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Pending
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{unreconciledCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Unreconciled transactions
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
