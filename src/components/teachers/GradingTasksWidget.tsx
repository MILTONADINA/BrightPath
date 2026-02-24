import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchGradingTasks } from "@/lib/api/teacher";
import { useAuth } from "@/contexts/AuthContext";

export function GradingTasksWidget() {
  const navigate = useNavigate();
  const { user } = useAuth(); // Assuming teacher context

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["grading-tasks", user?.id],
    queryFn: () => fetchGradingTasks(),
    enabled: !!user?.id
  });

  const pendingCount = tasks.reduce((sum, task) => sum + task.pending, 0);

  if (isLoading) {
    return (
      <Card>
         <CardContent className="p-4 text-center">Loading tasks...</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <AssignmentTurnedInIcon className="h-5 w-5" />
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
                <ErrorIcon className="h-5 w-5 text-destructive" />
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
                onClick={() => navigate(`/grade-entry/${task.id}`)}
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