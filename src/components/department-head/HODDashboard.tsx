import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useMeanScores } from "@/hooks/useMeanScores";

interface HODDashboardProps {
  departmentId: string;
  termId: string;
}

export function HODDashboard({ departmentId, termId }: HODDashboardProps) {
  const { isLoading } = useMeanScores(departmentId, termId);

  // Mock data for demonstration
  const departmentStats = {
    meanScore: 72.5,
    previousMean: 68.3,
    coverage: 85,
    classesVerified: 8,
    totalClasses: 12,
    outliers: 2,
  };

  const classMeans = [
    { class: "Form 1A", mean: 78.5, departmentMean: 72.5, variance: +6.0, trend: "up" },
    { class: "Form 1B", mean: 65.2, departmentMean: 72.5, variance: -7.3, trend: "down" },
    { class: "Form 2A", mean: 75.8, departmentMean: 72.5, variance: +3.3, trend: "up" },
    { class: "Form 2B", mean: 70.1, departmentMean: 72.5, variance: -2.4, trend: "down" },
  ];

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Department Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Department Mean</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{departmentStats.meanScore}%</div>
            <div className="flex items-center text-xs text-muted-foreground">
              <TrendingUpIcon className="mr-1 h-3 w-3 text-success" />
              +{(departmentStats.meanScore - departmentStats.previousMean).toFixed(1)} from last term
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Assessment Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{departmentStats.coverage}%</div>
            <Progress value={departmentStats.coverage} className="mt-2 h-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Classes Verified</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {departmentStats.classesVerified}/{departmentStats.totalClasses}
            </div>
            <Progress 
              value={(departmentStats.classesVerified / departmentStats.totalClasses) * 100} 
              className="mt-2 h-2" 
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Outlier Classes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{departmentStats.outliers}</div>
            <p className="text-xs text-muted-foreground">Need attention</p>
          </CardContent>
        </Card>
      </div>

      {/* Class Performance Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Class Performance vs Department Mean</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {classMeans.map((classData) => {
              const isOutlier = Math.abs(classData.variance) > 5;
              return (
                <div key={classData.class} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{classData.class}</span>
                      {isOutlier && (
                        <Badge variant="destructive" className="text-xs">
                          <WarningIcon className="mr-1 h-3 w-3" />
                          Outlier
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <span className="font-medium">{classData.mean}%</span>
                      <span className={classData.variance > 0 ? "text-success" : "text-destructive"}>
                        {classData.variance > 0 ? "+" : ""}{classData.variance.toFixed(1)}%
                      </span>
                      {classData.trend === "up" ? (
                        <TrendingUpIcon className="h-4 w-4 text-success" />
                      ) : (
                        <TrendingDownIcon className="h-4 w-4 text-destructive" />
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Progress value={classData.mean} className="h-2" />
                    </div>
                    <div className="w-20 text-xs text-muted-foreground text-right">
                      vs {classData.departmentMean}% dept
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Assessment Coverage by Subject */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Coverage by Subject</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              { subject: "Mathematics", planned: 3, completed: 3, coverage: 100 },
              { subject: "English", planned: 4, completed: 3, coverage: 75 },
              { subject: "Science", planned: 3, completed: 2, coverage: 67 },
            ].map((subject) => (
              <div key={subject.subject} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{subject.subject}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {subject.completed}/{subject.planned} completed
                    </span>
                    {subject.coverage === 100 && (
                      <CheckCircleIcon className="h-4 w-4 text-success" />
                    )}
                  </div>
                </div>
                <Progress value={subject.coverage} className="h-2" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
