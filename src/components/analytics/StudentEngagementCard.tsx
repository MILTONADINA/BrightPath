import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import RemoveIcon from "@mui/icons-material/Remove";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStudentEngagement } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

export function StudentEngagementCard() {
  const { data, isLoading } = useStudentEngagement();

  if (isLoading) return <LoadingSpinner />;
  if (!data) return null;

  const engagementMetrics = [
    {
      category: "Attendance",
      score: data.attendance.score,
      change: data.attendance.change,
      trend: data.attendance.trend,
      description: data.attendance.description,
    },
    {
      category: "Submissions",
      score: data.submissions.score,
      change: data.submissions.change,
      trend: data.submissions.trend,
      description: data.submissions.description,
    },
    {
      category: "Participation",
      score: data.participation.score,
      change: data.participation.change,
      trend: data.participation.trend,
      description: data.participation.description,
    },
  ];

  const overallEngagement = Math.round(
    engagementMetrics.reduce((sum, metric) => sum + metric.score, 0) /
      engagementMetrics.length
  );

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "up":
        return <TrendingUpIcon className="h-4 w-4 text-success" />;
      case "down":
        return <TrendingDownIcon className="h-4 w-4 text-destructive" />;
      default:
        return <RemoveIcon className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getTrendBadge = (change: number, trend: string) => {
    if (trend === "neutral") {
      return (
        <Badge variant="outline" className="text-muted-foreground">
          No change
        </Badge>
      );
    }
    return (
      <Badge variant={trend === "up" ? "default" : "destructive"}>
        {change > 0 ? "+" : ""}
        {change}%
      </Badge>
    );
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-success";
    if (score >= 75) return "text-primary";
    if (score >= 60) return "text-warning";
    return "text-destructive";
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4 sm:gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Student Engagement Index</CardTitle>
            <CardDescription className="text-base sm:text-sm">
              Overall student participation and involvement metrics
            </CardDescription>
          </div>
          <div className="text-center shrink-0">
            <div className={`text-5xl sm:text-4xl md:text-3xl font-bold ${getScoreColor(overallEngagement)}`}>
              {overallEngagement}%
            </div>
            <p className="text-sm sm:text-xs text-muted-foreground mt-1">Overall Score</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-8 sm:space-y-7 md:space-y-6">
        <div className="space-y-6 sm:space-y-5 md:space-y-4">
          {engagementMetrics.map((metric) => (
            <div key={metric.category} className="space-y-2.5 sm:space-y-2">
              <div className="flex items-center justify-between gap-4 sm:gap-3">
                <div className="flex items-center gap-3 sm:gap-2">
                  <span className="font-medium text-lg sm:text-base">{metric.category}</span>
                  {getTrendIcon(metric.trend)}
                </div>
                <div className="flex items-center gap-3 sm:gap-2">
                  <span className={`font-bold text-xl sm:text-lg md:text-base ${getScoreColor(metric.score)}`}>
                    {metric.score}%
                  </span>
                  {getTrendBadge(metric.change, metric.trend)}
                </div>
              </div>
              <Progress value={metric.score} className="h-3 sm:h-2.5 md:h-2" />
              <p className="text-sm sm:text-xs text-muted-foreground">{metric.description}</p>
            </div>
          ))}
        </div>

        <div className="rounded-lg bg-muted p-6 sm:p-5 md:p-4">
          <h4 className="font-medium mb-3 sm:mb-2 text-lg sm:text-base">Engagement Status</h4>
          <p className="text-base sm:text-sm text-muted-foreground">
            {overallEngagement >= 90
              ? "Excellent engagement! Student is highly active and participating well."
              : overallEngagement >= 75
              ? "Good engagement. Some areas could use improvement."
              : overallEngagement >= 60
              ? "Moderate engagement. Consider intervention strategies."
              : "Low engagement. Immediate attention required."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
