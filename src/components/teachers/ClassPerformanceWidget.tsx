import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BarChartIcon from "@mui/icons-material/BarChart";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function ClassPerformanceWidget() {
  const { user } = useAuth();

  const { data: classes = [], isLoading } = useQuery({
    queryKey: ["class-performance", user?.id],
    queryFn: async () => {
      // 1. Get classes for this teacher (assuming they are linked via assignments or schedule)
      // For now, let's get classes where assessments exist
      const { data: classList, error } = await supabase
        .from("classes")
        .select("id, name")
        .limit(5); // In real app, filter by teacher's classes

      if (error) throw error;
      if (!classList) return [];

      // 2. For each class, calculate avg grade
      const performanceData = await Promise.all(classList.map(async (cls) => {
        // Count students
        const { count: studentCount } = await supabase
          .from("student_enrollments")
          .select("id", { count: 'exact', head: true })
          .eq("class_id", cls.id)
          .eq("status", "active");
        
        // Get average grade from all grades in this class (inefficient but works for small scale)
        // Ideally use a DB view or RPC for this aggregation
        const { data: grades } = await supabase
          .from("grades")
          .select("score")
          .eq("class_id", cls.id) // Assuming grades table has class_id or joined
          .not("score", "is", null);

        const avg = grades && grades.length > 0 
          ? grades.reduce((sum, g) => sum + (g.score || 0), 0) / grades.length
          : 0;

        return {
          name: cls.name,
          students: studentCount || 0,
          average: Math.round(avg),
          trend: avg >= 50 ? "up" : "down" // Simple logic for trend
        };
      }));

      return performanceData.sort((a,b) => b.average - a.average);
    },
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