import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, Minus, Trophy, Target, Award, BookOpen } from "lucide-react";
import { useStudentStats } from "@/hooks/useStudentStats";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

interface StudentStatsCardProps {
  studentId: string;
  classId?: string;
  termId?: string;
  showComparison?: boolean;
}

export function StudentStatsCard({ 
  studentId, 
  classId, 
  termId,
  showComparison = true 
}: StudentStatsCardProps) {
  const { data: stats, isLoading, error } = useStudentStats(studentId, classId, termId);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <LoadingSpinner />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>Failed to load student statistics</AlertDescription>
      </Alert>
    );
  }

  if (!stats || stats.totalAssessments === 0) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>No assessment data available yet</AlertDescription>
      </Alert>
    );
  }

  const getTrendIcon = () => {
    if (stats.trend === "improving") return <TrendingUp className="h-4 w-4 text-success" />;
    if (stats.trend === "declining") return <TrendingDown className="h-4 w-4 text-destructive" />;
    return <Minus className="h-4 w-4 text-muted-foreground" />;
  };

  const getTrendColor = () => {
    if (stats.trend === "improving") return "text-success";
    if (stats.trend === "declining") return "text-destructive";
    return "text-muted-foreground";
  };

  return (
    <div className="space-y-4">
      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Score</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.averagePercentage.toFixed(1)}%</div>
            <Progress value={stats.averagePercentage} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.passRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {Math.round((stats.passRate / 100) * stats.totalAssessments)}/{stats.totalAssessments} passed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Performance Trend</CardTitle>
            {getTrendIcon()}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold capitalize ${getTrendColor()}`}>
              {stats.trend}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.trendPercentage > 0 && `${stats.trendPercentage.toFixed(1)}% change`}
            </p>
          </CardContent>
        </Card>

        {showComparison && stats.classComparison && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Class Position</CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.classComparison.position}/{stats.classComparison.totalStudents}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Class avg: {stats.classComparison.classAverage.toFixed(1)}%
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Subject Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Subject Performance
          </CardTitle>
          <CardDescription>Average scores across different subjects</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {stats.subjectStats.map((subject) => (
              <div key={subject.code} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{subject.name}</span>
                    <Badge variant="outline">{subject.code}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {subject.average.toFixed(1)}%
                    </span>
                    <Badge>{subject.grade}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Progress value={subject.average} className="flex-1" />
                  <span className="text-xs text-muted-foreground min-w-[80px] text-right">
                    {subject.count} assessment{subject.count !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Assessments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Assessments</CardTitle>
          <CardDescription>Latest assessment results</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {stats.recentAssessments.map((assessment) => (
              <div
                key={assessment.id}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-sm">{assessment.name}</p>
                    <Badge variant="outline" className="text-xs">
                      {assessment.courseName}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(assessment.date).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-bold">{assessment.grade}</div>
                  <div className="text-sm text-muted-foreground">
                    {assessment.score}/{assessment.totalMarks}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
