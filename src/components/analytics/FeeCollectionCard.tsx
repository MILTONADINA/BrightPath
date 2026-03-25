import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFeeCollection } from "@/hooks/useAdvancedAnalytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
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
          <Skeleton sx={{ height: '300px', width: '100%' }} />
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
          <Box component="p" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
            Start generating invoices to see collection analytics.
          </Box>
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
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Fee Collection Analysis</CardTitle>
        <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>Collection rates and breakdown</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: { xs: 3, sm: 2.5, md: 2 } }}>
          <Box>
            <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', mb: { xs: 1, sm: 0.75 } }}>Total Invoiced</Box>
            <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem' }, fontWeight: 700 }}>{formatCurrency(collection.totalInvoiced)}</Box>
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', mb: { xs: 1, sm: 0.75 } }}>Collection Rate</Box>
            <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem' }, fontWeight: 700, color: 'success.main' }}>{collection.collectionRate.toFixed(1)}%</Box>
          </Box>
        </Box>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="name" sx={{ fontSize: { sm: '0.75rem' } }} />
            <YAxis sx={{ fontSize: { sm: '0.75rem' } }} />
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
