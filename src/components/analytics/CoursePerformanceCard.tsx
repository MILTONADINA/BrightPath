import Box from "@mui/material/Box";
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
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Course Performance</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        {courses.map((course) => (
          <Box key={course.name} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
              <Box component="span" sx={{ fontWeight: 500, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{course.name}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                {course.trend === "up" ? (
                  <TrendingUpIcon sx={{ height: { xs: 24, sm: 20, md: 16 }, width: { xs: 24, sm: 20, md: 16 }, color: 'success.main', flexShrink: 0 }} />
                ) : (
                  <TrendingDownIcon sx={{ height: { xs: 24, sm: 20, md: 16 }, width: { xs: 24, sm: 20, md: 16 }, color: 'error.main', flexShrink: 0 }} />
                )}
                <Box component="span" sx={{ fontWeight: 700, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{course.average}%</Box>
              </Box>
            </Box>
            <Progress value={course.average} sx={{ height: { md: 8 } }} />
          </Box>
        ))}
      </CardContent>
    </Card>
  );
}
