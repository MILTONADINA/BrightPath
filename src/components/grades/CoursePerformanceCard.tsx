import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import RemoveIcon from "@mui/icons-material/Remove";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface CoursePerformance {
  courseId: string;
  courseName: string;
  courseCode: string;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  totalStudents: number;
  passRate: number;
  trend: "up" | "down" | "stable";
}

interface CoursePerformanceCardProps {
  courses: CoursePerformance[];
}

export function CoursePerformanceCard({ courses }: CoursePerformanceCardProps) {
  const getTrendIcon = (trend: "up" | "down" | "stable") => {
    switch (trend) {
      case "up":
        return <TrendingUpIcon className="h-4 w-4 text-success" />;
      case "down":
        return <TrendingDownIcon className="h-4 w-4 text-destructive" />;
      default:
        return <RemoveIcon className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Course Performance</CardTitle>
        <CardDescription>Average performance across all courses</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {courses.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No course data available
            </p>
          ) : (
            courses.map((course) => (
              <div
                key={course.courseId}
                className="space-y-2 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{course.courseName}</h4>
                      <Badge variant="outline" className="text-xs">
                        {course.courseCode}
                      </Badge>
                      {getTrendIcon(course.trend)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {course.totalStudents} students
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{course.averageScore.toFixed(1)}%</p>
                    <Badge
                      variant={
                        course.averageScore >= 70
                          ? "default"
                          : course.averageScore >= 50
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {course.averageScore >= 70
                        ? "Excellent"
                        : course.averageScore >= 50
                        ? "Good"
                        : "Needs Improvement"}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Pass Rate</span>
                    <span>{course.passRate.toFixed(1)}%</span>
                  </div>
                  <Progress value={course.passRate} className="h-2" />
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Highest</p>
                    <p className="font-semibold text-success">
                      {course.highestScore.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Lowest</p>
                    <p className="font-semibold text-destructive">
                      {course.lowestScore.toFixed(1)}%
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
