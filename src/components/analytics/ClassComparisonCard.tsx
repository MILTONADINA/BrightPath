import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, Minus, Award } from "lucide-react";
import { useClassComparison } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

export function ClassComparisonCard() {
  const { data: classComparison, isLoading } = useClassComparison();

  if (isLoading) return <LoadingSpinner />;
  if (!classComparison || classComparison.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Class Comparison</CardTitle>
          <CardDescription>No class data available</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const topClasses = classComparison.slice(0, 5);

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

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return <Award className="h-5 w-5 text-warning" />;
    }
    return (
      <Badge variant="outline" className="text-lg">
        #{rank}
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Class Performance Comparison</CardTitle>
        <CardDescription>
          Comparative analysis of all classes in the school
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {topClasses.map((cls, index) => (
          <div key={index} className="space-y-3 pb-4 border-b last:border-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getRankBadge(cls.rank)}
                <div>
                  <h4 className="font-semibold">{cls.class}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    {getTrendIcon(cls.trend)}
                    <span
                      className={`text-sm ${
                        cls.trend === "up"
                          ? "text-success"
                          : cls.trend === "down"
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {cls.change > 0 ? "+" : ""}
                      {cls.change}% from last term
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">{cls.averageScore}%</p>
                <p className="text-xs text-muted-foreground">Average</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Performance</span>
                  <span className="font-medium">{cls.averageScore}%</span>
                </div>
                <Progress value={cls.averageScore} className="h-2" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Attendance</span>
                  <span className="font-medium">{cls.attendance}%</span>
                </div>
                <Progress value={cls.attendance} className="h-2" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Behavior</span>
                  <span className="font-medium">{cls.behavior}%</span>
                </div>
                <Progress value={cls.behavior} className="h-2" />
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
