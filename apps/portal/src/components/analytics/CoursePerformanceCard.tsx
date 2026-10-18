import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
import { Progress } from "@/components/ui/progress";
import type { CoursePerformanceItem } from "@/lib/api/analytics";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface CoursePerformanceCardProps {
  courses?: CoursePerformanceItem[];
  isLoading?: boolean;
  isError?: boolean;
  retry?: () => void;
}

const ICON_SX = {
  height: { xs: 24, sm: 20, md: 16 },
  width: { xs: 24, sm: 20, md: 16 },
  flexShrink: 0,
};

function TrendIcon({ trend }: { trend: CoursePerformanceItem["trend"] }) {
  if (trend === "up")
    return <TrendingUpIcon sx={{ ...ICON_SX, color: "success.main" }} />;
  if (trend === "down")
    return <TrendingDownIcon sx={{ ...ICON_SX, color: "error.main" }} />;
  return <TrendingFlatIcon sx={{ ...ICON_SX, color: "text.secondary" }} />;
}

export function CoursePerformanceCard({
  courses,
  isLoading,
  isError,
  retry,
}: CoursePerformanceCardProps) {
  const items = courses ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Course Performance</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        {isLoading ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            Loading course performance…
          </Box>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              Course performance is unavailable.
              {retry && <Button onClick={retry} variant="outline" size="sm" sx={{ ml: 1 }}>Retry</Button>}
            </AlertDescription>
          </Alert>
        ) : items.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            No course performance data
          </Box>
        ) : (
          items.map((course) => (
            <Box key={course.name} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                <Box component="span" sx={{ fontWeight: 500, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{course.name}</Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                  <TrendIcon trend={course.trend} />
                  <Box component="span" sx={{ fontWeight: 700, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{course.average}%</Box>
                </Box>
              </Box>
              <Progress value={course.average} sx={{ height: { md: 8 } }} />
            </Box>
          ))
        )}
      </CardContent>
    </Card>
  );
}
