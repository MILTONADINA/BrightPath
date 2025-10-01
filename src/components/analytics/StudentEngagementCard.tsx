import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export function StudentEngagementCard() {
  // Mock engagement data
  const engagementMetrics = [
    {
      category: "Attendance",
      score: 92,
      change: 5,
      trend: "up",
      description: "Present 276/300 days",
    },
    {
      category: "Assignment Submission",
      score: 88,
      change: -2,
      trend: "down",
      description: "44/50 assignments on time",
    },
    {
      category: "Class Participation",
      score: 85,
      change: 0,
      trend: "neutral",
      description: "Active in 17/20 classes",
    },
    {
      category: "Assessment Performance",
      score: 90,
      change: 8,
      trend: "up",
      description: "Average score improving",
    },
  ];

  const overallEngagement = Math.round(
    engagementMetrics.reduce((sum, metric) => sum + metric.score, 0) /
      engagementMetrics.length
  );

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "up":
        return <TrendingUp className="h-4 w-4 text-success" />;
      case "down":
        return <TrendingDown className="h-4 w-4 text-destructive" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Student Engagement Index</CardTitle>
            <CardDescription>
              Overall student participation and involvement metrics
            </CardDescription>
          </div>
          <div className="text-center">
            <div className={`text-3xl font-bold ${getScoreColor(overallEngagement)}`}>
              {overallEngagement}%
            </div>
            <p className="text-xs text-muted-foreground">Overall Score</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          {engagementMetrics.map((metric, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{metric.category}</span>
                  {getTrendIcon(metric.trend)}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${getScoreColor(metric.score)}`}>
                    {metric.score}%
                  </span>
                  {getTrendBadge(metric.change, metric.trend)}
                </div>
              </div>
              <Progress value={metric.score} className="h-2" />
              <p className="text-xs text-muted-foreground">{metric.description}</p>
            </div>
          ))}
        </div>

        <div className="rounded-lg bg-muted p-4">
          <h4 className="font-medium mb-2">Engagement Status</h4>
          <p className="text-sm text-muted-foreground">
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
