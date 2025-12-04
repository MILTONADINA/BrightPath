import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "./TrendChart";
import { usePerformanceTrends } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PlanGate } from "@/components/auth/PlanGate";

export function PerformanceTrendsCard() {
  const { data, isLoading, error } = usePerformanceTrends();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load performance trends</AlertDescription>
      </Alert>
    );
  }

  const chartData = data?.flatMap((item) =>
    item.dates.map((date, index) => ({
      month: date,
      value: item.scores[index],
    }))
  ) || [];

  return (
    <PlanGate featureKey="advanced_analytics">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl sm:text-xl md:text-lg">Performance Trends</CardTitle>
        </CardHeader>
        <CardContent className="p-6 sm:p-5 md:p-4">
          <TrendChart
            title="Academic Performance Over Time"
            data={chartData}
          />
        </CardContent>
      </Card>
    </PlanGate>
  );
}
