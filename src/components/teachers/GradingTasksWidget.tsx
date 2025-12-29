import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ClipboardCheck, AlertCircle, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";

interface GradingTask {
  id: string;
  assessment: string;
  class: string;
  subject: string;
  submitted: number;
  total: number;
  pending: number;
  deadline: string;
}

export function GradingTasksWidget() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const staffId = user?.user_metadata?.staff_id;

  // Fetch real grading tasks from Supabase
  const { data: tasks = [], isLoading, error } = useQuery({
    queryKey: ["teacher-grading-tasks", staffId],
    queryFn: async () => {
      if (!staffId) return [];

      // Get assessments for this teacher's classes
      const { data: assessments, error: fetchError } = await supabase
        .from("assessments")
        .select(`
          id,
          name,
          due_date,
          class_id,
          subject_id,
          classes (
            name
          ),
          subjects (
            name
          )
        `)
        .eq("created_by", staffId)
        .eq("status", "published")
        .order("due_date", { ascending: true })
        .limit(5);

      if (fetchError) {
        console.error("Error fetching assessments:", fetchError);
        throw fetchError;
      }

      // For each assessment, get submission counts
      const gradingTasks: GradingTask[] = [];
      
      for (const assessment of assessments || []) {
        // Get total students in class
        const { count: totalStudents } = await supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("class_id", assessment.class_id);

        // Get count of graded submissions
        const { count: gradedCount } = await supabase
          .from("grades")
          .select("id", { count: "exact", head: true })
          .eq("assessment_id", assessment.id);

        const total = totalStudents || 0;
        const submitted = gradedCount || 0;

        gradingTasks.push({
          id: assessment.id,
          assessment: assessment.name,
          class: (assessment.classes as { name: string } | null)?.name || "Unknown Class",
          subject: (assessment.subjects as { name: string } | null)?.name || "Unknown Subject",
          submitted,
          total,
          pending: total - submitted,
          deadline: assessment.due_date ? format(new Date(assessment.due_date), "yyyy-MM-dd") : "N/A",
        });
      }

      return gradingTasks;
    },
    enabled: !!staffId,
  });

  const pendingCount = tasks.reduce((sum, task) => sum + task.pending, 0);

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
          <p>Unable to load grading tasks</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" />
            Grading Tasks
          </CardTitle>
          {pendingCount > 0 && (
            <Badge variant="destructive" className="animate-pulse">
              {pendingCount} pending
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {tasks.map((task) => (
          <div key={task.id} className="p-3 border rounded-lg space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{task.assessment}</p>
                <p className="text-sm text-muted-foreground">
                  {task.subject} - {task.class}
                </p>
              </div>
              {task.pending > 0 && (
                <AlertCircle className="h-5 w-5 text-destructive" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">
                  {task.submitted}/{task.total}
                </span>
              </div>
              <Progress
                value={task.total > 0 ? (task.submitted / task.total) * 100 : 0}
                className="h-2"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">Due: {task.deadline}</p>
              <Button
                size="sm"
                variant={task.pending > 0 ? "default" : "outline"}
                onClick={() => navigate("/grade-entry")}
              >
                {task.pending > 0 ? "Grade Now" : "View"}
              </Button>
            </div>
          </div>
        ))}

        {tasks.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            No pending grading tasks
          </div>
        )}
      </CardContent>
    </Card>
  );
}
