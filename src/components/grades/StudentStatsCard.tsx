import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import RemoveIcon from "@mui/icons-material/Remove";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStudentStats } from "@/hooks/useStudentStats";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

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
    if (stats.trend === "improving") return <TrendingUpIcon className="h-4 w-4 text-success" />;
    if (stats.trend === "declining") return <TrendingDownIcon className="h-4 w-4 text-destructive" />;
    return <RemoveIcon className="h-4 w-4 text-muted-foreground" />;
  };

  const getTrendColor = () => {
    if (stats.trend === "improving") return "text-success";
    if (stats.trend === "declining") return "text-destructive";
    return "text-muted-foreground";
  };

  return (
    <div className="space-y-4">
      {/* Overview Stats */}
      <div className="grid gap-5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
            <CardTitle className="text-base sm:text-sm font-medium">Average Score</CardTitle>
            <GpsFixedIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{stats.averagePercentage.toFixed(1)}%</div>
            <Progress value={stats.averagePercentage} className="mt-3 sm:mt-2 h-3 sm:h-2.5 md:h-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
            <CardTitle className="text-base sm:text-sm font-medium">Pass Rate</CardTitle>
            <EmojiEventsIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{stats.passRate.toFixed(1)}%</div>
            <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
              {Math.round((stats.passRate / 100) * stats.totalAssessments)}/{stats.totalAssessments} passed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
            <CardTitle className="text-base sm:text-sm font-medium">Performance Trend</CardTitle>
            {getTrendIcon()}
          </CardHeader>
          <CardContent>
            <div className={`text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold capitalize ${getTrendColor()}`}>
              {stats.trend}
            </div>
            <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
              {stats.trendPercentage > 0 && `${stats.trendPercentage.toFixed(1)}% change`}
            </p>
          </CardContent>
        </Card>

        {showComparison && stats.classComparison && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
              <CardTitle className="text-base sm:text-sm font-medium">Class Position</CardTitle>
              <EmojiEventsIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">
                {stats.classComparison.position}/{stats.classComparison.totalStudents}
              </div>
              <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
                Class avg: {stats.classComparison.classAverage.toFixed(1)}%
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Subject Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3 sm:gap-2.5 md:gap-2 text-2xl sm:text-xl md:text-lg">
            <MenuBookIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5" />
            Subject Performance
          </CardTitle>
          <CardDescription className="text-base sm:text-sm">Average scores across different subjects</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6 sm:space-y-5 md:space-y-4">
            {stats.subjectStats.map((subject) => (
              <div key={subject.code} className="space-y-3 sm:space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 sm:gap-2 flex-wrap">
                    <span className="font-medium text-lg sm:text-base">{subject.name}</span>
                    <Badge variant="outline" className="text-sm sm:text-xs">{subject.code}</Badge>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-2 shrink-0">
                    <span className="text-base sm:text-sm text-muted-foreground">
                      {subject.average.toFixed(1)}%
                    </span>
                    <Badge className="text-sm sm:text-xs">{subject.grade}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-3 sm:gap-2">
                  <Progress value={subject.average} className="flex-1 h-3 sm:h-2.5 md:h-2" />
                  <span className="text-sm sm:text-xs text-muted-foreground min-w-[100px] sm:min-w-[80px] text-right">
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
          <CardTitle className="text-2xl sm:text-xl md:text-lg">Recent Assessments</CardTitle>
          <CardDescription className="text-base sm:text-sm">Latest assessment results</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 sm:space-y-3">
            {stats.recentAssessments.map((assessment) => (
              <div
                key={assessment.id}
                className="flex items-center justify-between p-5 sm:p-4 md:p-3 border rounded-lg hover:bg-accent/50 transition-colors touch-manipulation"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 sm:gap-2 mb-2 sm:mb-1.5 md:mb-1 flex-wrap">
                    <p className="font-medium text-base sm:text-sm">{assessment.name}</p>
                    <Badge variant="outline" className="text-sm sm:text-xs">
                      {assessment.courseName}
                    </Badge>
                  </div>
                  <p className="text-sm sm:text-xs text-muted-foreground">
                    {new Date(assessment.date).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right ml-4 shrink-0">
                  <div className="font-bold text-xl sm:text-lg md:text-base">{assessment.grade}</div>
                  <div className="text-base sm:text-sm text-muted-foreground">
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
