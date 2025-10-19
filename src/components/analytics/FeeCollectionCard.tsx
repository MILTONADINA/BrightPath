import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFeeCollection } from "@/hooks/useAdvancedAnalytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";

export function FeeCollectionCard() {
  const { data: collection, isLoading } = useFeeCollection();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Fee Collection Analysis</CardTitle>
          <CardDescription>Loading collection data...</CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!collection) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Fee Collection Analysis</CardTitle>
          <CardDescription>No collection data available</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            Start generating invoices to see collection analytics.
          </p>
        </CardContent>
      </Card>
    );
  }

  const chartData = [
    { name: "Paid", value: collection.statusBreakdown.paid, fill: "hsl(var(--success))" },
    { name: "Pending", value: collection.statusBreakdown.pending, fill: "hsl(var(--warning))" },
    { name: "Overdue", value: collection.statusBreakdown.overdue, fill: "hsl(var(--destructive))" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl sm:text-xl md:text-lg">Fee Collection Analysis</CardTitle>
        <CardDescription className="text-base sm:text-sm">Collection rates and breakdown</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-5 md:gap-4">
          <div>
            <p className="text-base sm:text-sm text-muted-foreground mb-2 sm:mb-1.5">Total Invoiced</p>
            <p className="text-3xl sm:text-2xl md:text-xl font-bold">{formatCurrency(collection.totalInvoiced)}</p>
          </div>
          <div>
            <p className="text-base sm:text-sm text-muted-foreground mb-2 sm:mb-1.5">Collection Rate</p>
            <p className="text-3xl sm:text-2xl md:text-xl font-bold text-success">{collection.collectionRate.toFixed(1)}%</p>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="name" className="text-sm sm:text-xs" />
            <YAxis className="text-sm sm:text-xs" />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: "hsl(var(--background))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)",
                fontSize: "14px"
              }}
            />
            <Bar dataKey="value" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
