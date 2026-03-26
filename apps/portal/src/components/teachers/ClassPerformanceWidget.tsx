import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BarChartIcon from "@mui/icons-material/BarChart";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { fetchClassPerformanceData } from "@/lib/api/teacher";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

export function ClassPerformanceWidget() {
  const { user } = useAuth();

  const { data: classes = [], isLoading } = useQuery({
    queryKey: ["class-performance", user?.id],
    queryFn: () => fetchClassPerformanceData(),
    enabled: !!user?.id
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ p: 2, textAlign: 'center' }}>Loading performance...</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BarChartIcon sx={{ height: 20, width: 20 }} />
          Class Performance
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {classes.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>No performance data available</Box>
        ) : (
          classes.map((cls) => (
            <Box key={cls.name} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{cls.name}</Box>
                  <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                    <PeopleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                    {cls.students}
                  </Badge>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUpIcon
                    className={`h-4 w-4 ${
                      cls.trend === "up" ? "text-green-500" : "text-red-500"
                    }`}
                  />
                  <Box component="p" sx={{ fontWeight: 700 }}>{cls.average}%</Box>
                </Box>
              </Box>
              <Progress value={cls.average} sx={{ height: 8 }} />
            </Box>
          ))
        )}
      </CardContent>
    </Card>
  );
}
