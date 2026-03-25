import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Badge } from "@/components/ui/badge";
import { subMonths, format, startOfMonth, endOfMonth } from "date-fns";
import { getChartColor } from "@/lib/chart-colors";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";

interface CollectionReportCardProps {
  invoices?: BillingInvoice[];
}

export function CollectionReportCard({ invoices = [] }: CollectionReportCardProps) {
  // Generate 6 months of collection data
  const collectionData = Array.from({ length: 6 }, (_, i) => {
    const date = subMonths(new Date(), 5 - i);
    const monthStart = startOfMonth(date);
    const monthEnd = endOfMonth(date);

    const monthInvoices = invoices.filter((inv) => {
      const invDate = new Date(inv.created_at);
      return invDate >= monthStart && invDate <= monthEnd;
    });

    const totalInvoiced = monthInvoices.reduce(
      (sum, inv) => sum + (inv.total_amount || 0),
      0
    );

    const totalCollected = monthInvoices.reduce(
      (sum, inv) => sum + (inv.paid_amount || 0),
      0
    );

    const collectionRate = totalInvoiced > 0 
      ? (totalCollected / totalInvoiced) * 100 
      : 0;

    return {
      month: format(date, "MMM"),
      invoiced: Math.round(totalInvoiced),
      collected: Math.round(totalCollected),
      rate: Math.round(collectionRate),
    };
  });

  // Calculate overall metrics
  const totalInvoiced = collectionData.reduce((sum, m) => sum + m.invoiced, 0);
  const totalCollected = collectionData.reduce((sum, m) => sum + m.collected, 0);
  const overallRate = totalInvoiced > 0 
    ? (totalCollected / totalInvoiced) * 100 
    : 0;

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
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
                maximumFractionDigits: 0,
              }).format(totalInvoiced)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Collected</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
                maximumFractionDigits: 0,
              }).format(totalCollected)}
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
              formatter={(value: number) =>
                new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                  maximumFractionDigits: 0,
                }).format(value)
              }
            />
            <Legend />
            <Bar dataKey="invoiced" fill={getChartColor('info')} name="Invoiced" />
            <Bar dataKey="collected" fill={getChartColor('success')} name="Collected" />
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
                      sx={{ height: '100%', bgcolor: 'success.main' }}
                      style={{ width: `${month.rate}%` }}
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
