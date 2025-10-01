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
        <CardTitle>Fee Collection Analysis</CardTitle>
        <CardDescription>Collection rates and breakdown</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Total Invoiced</p>
            <p className="text-2xl font-bold">{formatCurrency(collection.totalInvoiced)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Collection Rate</p>
            <p className="text-2xl font-bold text-success">{collection.collectionRate.toFixed(1)}%</p>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="name" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: "hsl(var(--background))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)"
              }}
            />
            <Bar dataKey="value" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
