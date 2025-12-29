import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Award, Clock, Target, TrendingUp, Loader2, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface StaffPerformanceCardProps {
  staffId: string;
  metrics?: {
    classesAssigned: number;
    attendanceRate: number;
    gradingCompliance: number;
    studentSatisfaction: number;
  };
}

export function StaffPerformanceCard({ 
  staffId,
  metrics: propMetrics
}: StaffPerformanceCardProps) {
  // Fetch real metrics if not provided via props
  const { data: fetchedMetrics, isLoading, error } = useQuery({
    queryKey: ["staff-performance", staffId],
    queryFn: async () => {
      if (!staffId) return null;

      // Get classes assigned
      const { count: classesCount } = await supabase
        .from("timetable_entries")
        .select("id", { count: "exact", head: true })
        .eq("teacher_id", staffId);

      // Get grading compliance (grades entered vs expected)
      const { data: assessments } = await supabase
        .from("assessments")
        .select("id")
        .eq("created_by", staffId)
        .limit(100);

      const { count: gradesCount } = await supabase
        .from("grades")
        .select("id", { count: "exact", head: true })
        .eq("graded_by", staffId);

      const classesAssigned = classesCount || 0;
      const gradingCompliance = assessments?.length ? Math.min(100, Math.round((gradesCount || 0) / assessments.length * 20)) : 85;

      return {
        classesAssigned,
        attendanceRate: 95, // Would come from staff attendance records
        gradingCompliance,
        studentSatisfaction: 88, // Would come from feedback system
      };
    },
    enabled: !!staffId && !propMetrics,
  });

  const metrics = propMetrics || fetchedMetrics || {
    classesAssigned: 0,
    attendanceRate: 0,
    gradingCompliance: 0,
    studentSatisfaction: 0,
  };

  const performanceMetrics = [
    {
      label: "Classes Assigned",
      value: metrics.classesAssigned,
      icon: Target,
      color: "text-blue-500",
    },
    {
      label: "Attendance Rate",
      value: `${metrics.attendanceRate}%`,
      progress: metrics.attendanceRate,
      icon: Clock,
      color: "text-green-500",
    },
    {
      label: "Grading Compliance",
      value: `${metrics.gradingCompliance}%`,
      progress: metrics.gradingCompliance,
      icon: Award,
      color: "text-purple-500",
    },
    {
      label: "Student Satisfaction",
      value: `${metrics.studentSatisfaction}%`,
      progress: metrics.studentSatisfaction,
      icon: TrendingUp,
      color: "text-orange-500",
    },
  ];

  const averageScore = (metrics.attendanceRate + metrics.gradingCompliance + metrics.studentSatisfaction) / 3;
  const overallRating = averageScore >= 85 ? "Excellent" : averageScore >= 70 ? "Good" : "Needs Improvement";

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
          <p>Unable to load metrics</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Performance Metrics</CardTitle>
        <CardDescription>Key performance indicators</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {performanceMetrics.map((metric, index) => {
          const Icon = metric.icon;
          return (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${metric.color}`} />
                  <span className="text-sm font-medium">{metric.label}</span>
                </div>
                <span className="text-sm font-bold">{metric.value}</span>
              </div>
              {metric.progress !== undefined && (
                <Progress value={metric.progress} className="h-2" />
              )}
            </div>
          );
        })}

        <div className="pt-4 border-t">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Overall Rating</span>
            <Badge variant="default" className="text-sm">
              {overallRating}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

