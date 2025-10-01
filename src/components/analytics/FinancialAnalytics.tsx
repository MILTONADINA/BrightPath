import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "./TrendChart";
import { FeeCollectionCard } from "./FeeCollectionCard";
import { InvoiceSummaryCard } from "./InvoiceSummaryCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DollarSign, TrendingUp, AlertCircle, CheckCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export function FinancialAnalytics() {
  const { data: analytics, isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load financial analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(4250000)}</div>
            <p className="text-xs text-muted-foreground">
              +12.5% from last term
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">87.3%</div>
            <p className="text-xs text-muted-foreground">
              +3.2% from last month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(620000)}</div>
            <p className="text-xs text-muted-foreground">
              156 pending invoices
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Paid This Month</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(890000)}</div>
            <p className="text-xs text-muted-foreground">
              234 transactions
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        <TrendChart
          title="Monthly Revenue Trend"
          data={[
            { month: "Jan", value: 850000 },
            { month: "Feb", value: 920000 },
            { month: "Mar", value: 880000 },
            { month: "Apr", value: 890000 },
          ]}
        />
        <FeeCollectionCard />
      </div>

      {/* Detailed Analytics */}
      <InvoiceSummaryCard />
    </div>
  );
}