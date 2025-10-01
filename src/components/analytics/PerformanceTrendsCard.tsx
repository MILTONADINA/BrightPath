import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "./TrendChart";
import { usePerformanceTrends } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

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
    <Card>
      <CardHeader>
        <CardTitle>Performance Trends</CardTitle>
      </CardHeader>
      <CardContent>
        <TrendChart
          title="Academic Performance Over Time"
          data={chartData}
        />
      </CardContent>
    </Card>
  );
}