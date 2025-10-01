import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown } from "lucide-react";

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
        <CardTitle>Course Performance</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {courses.map((course) => (
          <div key={course.name} className="space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span className="font-medium">{course.name}</span>
              <div className="flex items-center gap-2">
                {course.trend === "up" ? (
                  <TrendingUp className="h-4 w-4 text-green-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-500" />
                )}
                <span className="font-bold">{course.average}%</span>
              </div>
            </div>
            <Progress value={course.average} className="h-2" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}