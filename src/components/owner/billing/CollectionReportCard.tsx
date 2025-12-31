import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Badge } from "@/components/ui/badge";
import { subMonths, format, startOfMonth, endOfMonth } from "date-fns";
import { getChartColor } from "@/lib/chart-colors";
import { BillingInvoice } from "@/types/common";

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
      <CardContent className="space-y-6">
        {/* Key Metrics */}
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Total Invoiced</p>
            <p className="text-2xl font-bold">
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
                maximumFractionDigits: 0,
              }).format(totalInvoiced)}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Total Collected</p>
            <p className="text-2xl font-bold">
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
                maximumFractionDigits: 0,
              }).format(totalCollected)}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Collection Rate</p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold">{overallRate.toFixed(1)}%</p>
              <Badge
                variant={rateChange >= 0 ? "default" : "destructive"}
                className="flex items-center gap-1"
              >
                {rateChange >= 0 ? (
                  <TrendingUpIcon className="h-3 w-3" />
                ) : (
                  <TrendingDownIcon className="h-3 w-3" />
                )}
                {Math.abs(rateChange).toFixed(1)}%
              </Badge>
            </div>
          </div>
        </div>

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
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Monthly Collection Rates</h4>
          <div className="space-y-2">
            {collectionData.map((month) => (
              <div key={month.month} className="flex items-center gap-3">
                <div className="w-16 text-sm">{month.month}</div>
                <div className="flex-1">
                  <div className="h-6 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-600"
                      style={{ width: `${month.rate}%` }}
                    />
                  </div>
                </div>
                <div className="w-16 text-sm text-right font-medium">
                  {month.rate}%
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
