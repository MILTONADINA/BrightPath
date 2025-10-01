import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "./TrendChart";
import { usePerformanceTrends } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function PerformanceTrendsCard() {
  // Using mock data for performance trends overview
  const data = [
    { courseName: "Mathematics", average: 85, dates: ["2025-01", "2025-02", "2025-03"], scores: [82, 85, 87], courseId: "math", trend: "improving" as const },
    { courseName: "English", average: 78, dates: ["2025-01", "2025-02", "2025-03"], scores: [80, 78, 76], courseId: "eng", trend: "declining" as const },
  ];
  const isLoading = false;
  const error = null;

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