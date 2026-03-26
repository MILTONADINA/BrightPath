import Box from "@mui/material/Box";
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
        return <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "down":
        return <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default:
        return <RemoveIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Course Performance</CardTitle>
        <CardDescription>Average performance across all courses</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {courses.length === 0 ? (
            <Box component="p" sx={{  textAlign: 'center', py: 4 ,  color: 'text.secondary'  }}>
              No course data available
            </Box>
          ) : (
            courses.map((course) => (
              <Box
                key={course.courseId}
                sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 2, borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 0.2s' ,  border: 1, borderColor: 'divider' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="h4" sx={{ fontWeight: 600 }}>{course.courseName}</Box>
                      <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                        {course.courseCode}
                      </Badge>
                      {getTrendIcon(course.trend)}
                    </Box>
                    <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>
                      {course.totalStudents} students
                    </Box>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{course.averageScore.toFixed(1)}%</Box>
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
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box sx={{  display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' ,  color: 'text.secondary'  }}>
                    <Box component="span">Pass Rate</Box>
                    <Box component="span">{course.passRate.toFixed(1)}%</Box>
                  </Box>
                  <Progress value={course.passRate} sx={{ height: 8 }} />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, pt: 1, fontSize: '0.875rem' }}>
                  <Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Highest</Box>
                    <Box component="p" sx={{  fontWeight: 600 ,  color: 'success.main'  }}>
                      {course.highestScore.toFixed(1)}%
                    </Box>
                  </Box>
                  <Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Lowest</Box>
                    <Box component="p" sx={{  fontWeight: 600 ,  color: 'error.main'  }}>
                      {course.lowestScore.toFixed(1)}%
                    </Box>
                  </Box>
                </Box>
              </Box>
            ))
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
