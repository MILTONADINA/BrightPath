/**
 * Bank Accounts - Stats Cards
 * Extracted from BankAccounts.tsx for file size compliance
 */

import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFeeAggregate, type FeeCurrencyResolution } from "@/lib/fee-currency";
import Box from "@mui/material/Box";
import { compareExactMoney } from '@/lib/exact-money';

interface BankAccountsStatsCardsProps {
  totalBalance: string;
  accountCount: number;
  activeAccountsCount: number;
  thisMonthChange: string;
  totalBalanceCurrency?: FeeCurrencyResolution;
  thisMonthCurrency?: FeeCurrencyResolution;
  unreconciledCount: number;
}

export function BankAccountsStatsCards({
  totalBalance,
  accountCount,
  activeAccountsCount,
  thisMonthChange,
  totalBalanceCurrency,
  thisMonthCurrency,
  unreconciledCount,
}: BankAccountsStatsCardsProps) {
  const changeDirection = compareExactMoney(thisMonthChange, '0.00');
  const isNonNegative = changeDirection !== null && changeDirection !== -1;
  const hasSingleChangeCurrency = thisMonthCurrency?.kind === 'single';

  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatFeeAggregate(totalBalance, totalBalanceCurrency ?? { kind: 'unavailable' })}
          </Box>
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
          <Box
            component="p"
            sx={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: changeDirection === null ? 'text.secondary' : isNonNegative ? 'success.main' : 'error.main',
            }}
          >
            {hasSingleChangeCurrency && isNonNegative ? "+" : ""}
            {formatFeeAggregate(thisMonthChange, thisMonthCurrency ?? { kind: 'unavailable' })}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {isNonNegative ? (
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
