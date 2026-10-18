import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useFeeCollection } from "@/hooks/useAdvancedAnalytics";
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { ErrorState } from "@/components/shared/ErrorState";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

export function InvoiceSummaryCard() {
  const { data: collection, isLoading, error, refetch } = useFeeCollection();
  const { formatCurrency: formatTenantMoney } = useTenantConfig();
  // See FeeCollectionCard: never the one-argument formatCurrency on money the
  // server summed — its default is KES.
  const money = (amount: unknown, code?: string | null) =>
    code ? formatMoneyByCode(amount, code) : formatTenantMoney(amount);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Invoice Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton sx={{ height: '160px', width: '100%' }} />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader><CardTitle>Invoice Summary</CardTitle></CardHeader>
        <CardContent>
          <ErrorState error={error} title="Invoice summary unavailable" retry={() => void refetch()} />
        </CardContent>
      </Card>
    );
  }

  if (!collection) {
    return (
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Invoice Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
            Start generating invoices to see the invoice summary.
          </Box>
        </CardContent>
      </Card>
    );
  }

  const summary: Array<{ status: string; amount: unknown; color: BadgeVariant }> = [
    { status: "Paid", amount: collection.statusBreakdown.paid, color: "default" },
    { status: "Pending", amount: collection.statusBreakdown.pending, color: "secondary" },
    // Omitted, not zeroed, when the server could not state it.
    ...(collection.statusBreakdown.overdue === null
      ? []
      : [{ status: "Overdue", amount: collection.statusBreakdown.overdue, color: "destructive" as BadgeVariant }]),
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Invoice Summary</CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5 } }}>
          {summary.map((item) => (
            <Box key={item.status} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: { xs: 2.5, sm: 2, md: 1.5 }, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box>
                <Badge variant={item.color} sx={{ fontSize: { sm: '0.75rem' } }}>{item.status}</Badge>
              </Box>
              <Box component="p" sx={{ fontSize: { xs: '1.5rem', sm: '1.25rem', md: '1.125rem' }, fontWeight: 700 }}>{money(item.amount, collection.currency)}</Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
