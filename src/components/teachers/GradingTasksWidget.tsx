import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";

export function GradingTasksWidget() {
  const navigate = useNavigate();

  // Mock data - in real app, fetch pending grading tasks
  const tasks = [
    {
      id: "1",
      assessment: "Mid-Term Exam",
      class: "Form 3 East",
      subject: "Mathematics",
      submitted: 42,
      total: 42,
      pending: 0,
      deadline: "2025-10-15",
    },
    {
      id: "2",
      assessment: "Quiz 2",
      class: "Form 4 West",
      subject: "Physics",
      submitted: 35,
      total: 38,
      pending: 3,
      deadline: "2025-10-12",
    },
  ];

  const pendingCount = tasks.reduce((sum, task) => sum + task.pending, 0);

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
                value={(task.submitted / task.total) * 100}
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