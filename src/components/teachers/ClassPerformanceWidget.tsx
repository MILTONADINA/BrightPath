import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BarChart3, Users, TrendingUp, TrendingDown, Loader2, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface ClassPerformance {
  name: string;
  students: number;
  average: number;
  trend: "up" | "down";
}

export function ClassPerformanceWidget() {
  const { user } = useAuth();
  const staffId = user?.user_metadata?.staff_id;

  // Fetch class performance data for this teacher
  const { data: classes = [], isLoading, error } = useQuery({
    queryKey: ["teacher-class-performance", staffId],
    queryFn: async () => {
      if (!staffId) return [];

      // Get classes this teacher teaches
      const { data: timetableClasses, error: timetableError } = await supabase
        .from("timetable_entries")
        .select(`
          class_id,
          classes (
            id,
            name
          )
        `)
        .eq("teacher_id", staffId);

      if (timetableError) {
        console.error("Error fetching classes:", timetableError);
        throw timetableError;
      }

      // Get unique classes
      const uniqueClasses = new Map<string, string>();
      for (const entry of timetableClasses || []) {
        const cls = entry.classes as { id: string; name: string } | null;
        if (cls && !uniqueClasses.has(cls.id)) {
          uniqueClasses.set(cls.id, cls.name);
        }
      }

      // Fetch performance data for each class
      const classPerformance: ClassPerformance[] = [];
      
      for (const [classId, className] of uniqueClasses) {
        // Get student count
        const { count: studentCount } = await supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("class_id", classId);

        // Get average grade for this class
        const { data: grades } = await supabase
          .from("grades")
          .select("percentage")
          .eq("class_id", classId)
          .limit(100);

        const percentages = (grades || [])
          .map(g => Number(g.percentage))
          .filter(p => !isNaN(p));
        
        const average = percentages.length > 0
          ? Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)
          : 0;

        classPerformance.push({
          name: className,
          students: studentCount || 0,
          average,
          trend: average >= 70 ? "up" : "down",
        });
      }

      return classPerformance.slice(0, 5);
    },
    enabled: !!staffId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-6 w-6 mb-2" />
          <p>Unable to load class data</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Class Performance
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {classes.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">
            No classes assigned
          </p>
        ) : (
          classes.map((cls) => (
            <div key={cls.name} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{cls.name}</p>
                  <Badge variant="outline" className="text-xs">
                    <Users className="h-3 w-3 mr-1" />
                    {cls.students}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  {cls.trend === "up" ? (
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-500" />
                  )}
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
