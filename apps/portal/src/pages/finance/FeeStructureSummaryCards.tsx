import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface FeeStructureSummaryCardsProps {
  totalItems: number;
  activeCount: number;
  totalAmount: string;
  /**
   * The TENANT's formatter. `fee_structures` has no currency column, so its
   * amounts are in the tenant's own unit — the page used to print a "KES"
   * literal here, mislabelling every non-Kenyan school's fees.
   */
  formatMoney: (amount: unknown) => string;
}

export function FeeStructureSummaryCards({
  totalItems,
  activeCount,
  totalAmount,
  formatMoney,
}: FeeStructureSummaryCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Fee Items</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalItems}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Fees</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{activeCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Amount</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatMoney(totalAmount)}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
