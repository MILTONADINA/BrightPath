import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFeeAggregate } from "@/lib/fee-currency";
import Box from "@mui/material/Box";

interface FinanceMetricsCardsProps {
  totalCollected: string;
  totalPending: string;
  pendingCount: number;
  collectionRate: number;
  totalInvoiced: string;
  /**
   * ISO-4217 unit /finance/summary narrowed its aggregate to. The server names
   * it precisely so a consumer does not have to guess — and a guessed symbol
   * misstates the debt (invoice-stats.helper.ts). `null` means the server named
   * none, in which case the amount is shown WITHOUT a fabricated unit rather
   * than defaulted to KES.
   */
  currency: string | null;
}

export function FinanceMetricsCards({
  totalCollected,
  totalPending,
  pendingCount,
  collectionRate,
  totalInvoiced,
  currency,
}: FinanceMetricsCardsProps) {
  const money = (amount: unknown) =>
    formatFeeAggregate(
      amount,
      currency ? { kind: "single", currency } : { kind: "unavailable" },
    );
  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Revenue
          </CardTitle>
          <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {money(totalCollected)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Sum of all paid invoices
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Outstanding Balances
          </CardTitle>
          <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {money(totalPending)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Total unpaid amount
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Pending Invoices
          </CardTitle>
          <DescriptionIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pendingCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Invoices awaiting payment
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Collection Rate
          </CardTitle>
          <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {collectionRate.toFixed(1)}%
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Of {money(totalInvoiced)} invoiced
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
