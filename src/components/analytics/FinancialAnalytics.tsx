import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { TrendChart } from "./TrendChart";
import { FeeCollectionCard } from "./FeeCollectionCard";
import { InvoiceSummaryCard } from "./InvoiceSummaryCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatCurrency } from "@/lib/utils";
import { PlanGate } from "@/components/auth/PlanGate";

export function FinancialAnalytics() {
  const { isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load financial analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <PlanGate featureKey="advanced_analytics">
      <div className="space-y-6 sm:space-y-5 md:space-y-6">
        {/* Overview Stats */}
        <div className="grid gap-5 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Total Revenue</CardTitle>
            <AttachMoneyIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">{formatCurrency(4250000)}</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              +12.5% from last term
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Collection Rate</CardTitle>
            <TrendingUpIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">87.3%</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              +3.2% from last month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Outstanding</CardTitle>
            <ErrorIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">{formatCurrency(620000)}</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              156 pending invoices
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Paid This Month</CardTitle>
            <CheckCircleIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">{formatCurrency(890000)}</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              234 transactions
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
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
    </PlanGate>
  );
}
