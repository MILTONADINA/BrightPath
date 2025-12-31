import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Progress } from "@/components/ui/progress";

export function CoursePerformanceCard() {
  const courses = [
    { name: "Mathematics", average: 85, trend: "up" },
    { name: "English", average: 78, trend: "down" },
    { name: "Science", average: 82, trend: "up" },
    { name: "History", average: 76, trend: "up" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl sm:text-xl md:text-lg">Course Performance</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
        {courses.map((course) => (
          <div key={course.name} className="space-y-2.5 sm:space-y-2">
            <div className="flex justify-between items-center text-base sm:text-sm">
              <span className="font-medium text-lg sm:text-base">{course.name}</span>
              <div className="flex items-center gap-3 sm:gap-2">
                {course.trend === "up" ? (
                  <TrendingUpIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-green-500 shrink-0" />
                ) : (
                  <TrendingDownIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-red-500 shrink-0" />
                )}
                <span className="font-bold text-lg sm:text-base">{course.average}%</span>
              </div>
            </div>
            <Progress value={course.average} className="h-3 sm:h-2.5 md:h-2" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
