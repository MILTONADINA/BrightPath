import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Badge } from "@/components/ui/badge";
import { subMonths, format, startOfMonth, endOfMonth } from "date-fns";
import { getChartColor } from "@/lib/chart-colors";
import { Box } from "@mui/material";
import { formatFeeAggregate } from "@/lib/fee-currency";
import { resolveSubscriptionAggregateCurrency } from "@/lib/subscription-currency";
import { type BillingInvoiceLike, invoiceAmount, invoicePaid, periodTimestamp } from "./billing-invoice-fields";
import {
  exactMoneyDisplayNumber,
  exactMoneyRatioPercent,
  sumExactMoney,
} from "@/lib/exact-money";

interface CollectionReportCardProps {
  invoices?: Array<BillingInvoiceLike & { id: string; currency?: string | null }>;
}

export function CollectionReportCard({ invoices = [] }: CollectionReportCardProps) {
  const aggregateCurrency = resolveSubscriptionAggregateCurrency(invoices);
  const formatSubscriptionMoney = (amount: unknown) =>
    formatFeeAggregate(amount, aggregateCurrency);
  // Generate 6 months of collection data
  const collectionData = Array.from({ length: 6 }, (_, i) => {
    const date = subMonths(new Date(), 5 - i);
    const monthStart = startOfMonth(date);
    const monthEnd = endOfMonth(date);

    const monthInvoices = invoices.filter((inv) => {
      const timestamp = periodTimestamp(inv);
      const invDate = timestamp ? new Date(timestamp) : new Date(NaN);
      return invDate >= monthStart && invDate <= monthEnd;
    });

    const totalInvoiced = sumExactMoney(
      monthInvoices.map(invoiceAmount),
      "monthly invoiced amount",
    );
    const totalCollected = sumExactMoney(
      monthInvoices.map(invoicePaid),
      "monthly collected amount",
    );
    const collectionRate = exactMoneyRatioPercent(totalCollected, totalInvoiced) ?? 0;

    return {
      month: format(date, "MMM"),
      invoiced: totalInvoiced,
      collected: totalCollected,
      invoicedChart: exactMoneyDisplayNumber(totalInvoiced) ?? 0,
      collectedChart: exactMoneyDisplayNumber(totalCollected) ?? 0,
      rate: Math.round(collectionRate),
    };
  });

  // Calculate overall metrics
  const totalInvoiced = sumExactMoney(
    collectionData.map((month) => month.invoiced),
    "total invoiced amount",
  );
  const totalCollected = sumExactMoney(
    collectionData.map((month) => month.collected),
    "total collected amount",
  );
  const overallRate = exactMoneyRatioPercent(totalCollected, totalInvoiced) ?? 0;

  const lastMonthRate = collectionData[collectionData.length - 1]?.rate || 0;
  const previousMonthRate = collectionData[collectionData.length - 2]?.rate || 0;
  const rateChange = lastMonthRate - previousMonthRate;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Collection Report</CardTitle>
        <CardDescription>
          Invoice vs. payment collection over time
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Key Metrics */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Invoiced</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(totalInvoiced)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Collected</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(totalCollected)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Collection Rate</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overallRate.toFixed(1)}%</Box>
              <Badge
                variant={rateChange >= 0 ? "default" : "destructive"}
                sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
              >
                {rateChange >= 0 ? (
                  <TrendingUpIcon sx={{ height: 12, width: 12 }} />
                ) : (
                  <TrendingDownIcon sx={{ height: 12, width: 12 }} />
                )}
                {Math.abs(rateChange).toFixed(1)}%
              </Badge>
            </Box>
          </Box>
        </Box>

        {/* Collection Chart */}
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={collectionData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip
              formatter={(_value, name, item) =>
                formatSubscriptionMoney(
                  name === "Invoiced" ? item.payload.invoiced : item.payload.collected,
                )
              }
            />
            <Legend />
            <Bar dataKey="invoicedChart" fill={getChartColor('info')} name="Invoiced" />
            <Bar dataKey="collectedChart" fill={getChartColor('success')} name="Collected" />
          </BarChart>
        </ResponsiveContainer>

        {/* Monthly Breakdown */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Monthly Collection Rates</Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {collectionData.map((month) => (
              <Box key={month.month} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ width: 64, fontSize: '0.875rem' }}>{month.month}</Box>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ height: 24, bgcolor: 'grey.100', borderRadius: '50%', overflow: 'hidden' }}>
                    <Box
                      sx={{ height: '100%', bgcolor: 'success.main', width: `${month.rate}%` }}
                    />
                  </Box>
                </Box>
                <Box sx={{ width: 64, fontSize: '0.875rem', textAlign: 'right', fontWeight: 500 }}>
                  {month.rate}%
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
