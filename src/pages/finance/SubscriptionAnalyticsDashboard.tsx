/**
 * Subscription Analytics Dashboard
 * View subscription revenue and analytics
 */

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PercentIcon from "@mui/icons-material/Percent";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useSubscriptionAnalytics } from "@/hooks/useSubscriptionAnalytics";
import { useTranslation } from "react-i18next";

export default function SubscriptionAnalyticsDashboard() {
  const { t } = useTranslation('pages');
  const { revenueTrend, mrr, arr, avgInvoice, collectionRate, paymentMethods, error } = useSubscriptionAnalytics();

  const isLoading = mrr === undefined;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Subscription Analytics" description="Revenue and subscription metrics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">MRR</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${(mrr || 0).toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">ARR</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">${(arr || 0).toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Invoice</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">${(avgInvoice || 0).toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
            <PercentIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{(collectionRate || 0).toFixed(1)}%</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Revenue Trend</CardTitle><CardDescription>Last 6 months</CardDescription></CardHeader>
          <CardContent>
            {revenueTrend && revenueTrend.length > 0 ? (
              <div className="space-y-3">
                {revenueTrend.map((m) => (
                  <div key={m.month} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{m.month}</span>
                      <span>${m.revenue.toLocaleString()}</span>
                    </div>
                    <Progress value={Math.min((m.revenue / Math.max(...revenueTrend.map(r => r.revenue))) * 100, 100)} className="h-2" />
                  </div>
                ))}
              </div>
            ) : (<div className="text-center py-12 text-muted-foreground"><TrendingUpIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No revenue data</p></div>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Payment Methods</CardTitle><CardDescription>By revenue</CardDescription></CardHeader>
          <CardContent>
            {paymentMethods && paymentMethods.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {paymentMethods.map((pm) => (
                    <TableRow key={pm.method}>
                      <TableCell className="font-medium capitalize">{pm.method}</TableCell>
                      <TableCell className="text-right">${pm.amount.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<div className="text-center py-12 text-muted-foreground"><AttachMoneyIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No payment data</p></div>)}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
