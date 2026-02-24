import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BarChartIcon from "@mui/icons-material/BarChart";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { fetchClassPerformanceData } from "@/lib/api/teacher";
import { useAuth } from "@/contexts/AuthContext";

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
        <CardContent className="p-4 text-center">Loading performance...</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChartIcon className="h-5 w-5" />
          Class Performance
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {classes.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">No performance data available</div>
        ) : (
          classes.map((cls) => (
            <div key={cls.name} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{cls.name}</p>
                  <Badge variant="outline" className="text-xs">
                    <PeopleIcon className="h-3 w-3 mr-1" />
                    {cls.students}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUpIcon
                    className={`h-4 w-4 ${
                      cls.trend === "up" ? "text-green-500" : "text-red-500"
                    }`}
                  />
                  <p className="font-bold">{cls.average}%</p>
                </div>
              </div>
              <Progress value={cls.average} className="h-2" />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
