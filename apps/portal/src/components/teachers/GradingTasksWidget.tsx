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
import { Box } from "@mui/material";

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
         <CardContent sx={{ p: 2, textAlign: 'center' }}>Loading tasks...</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
            Grading Tasks
          </CardTitle>
          {pendingCount > 0 && (
            <Badge variant="destructive" sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
              {pendingCount} pending in shown tasks
            </Badge>
          )}
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {tasks.map((task) => (
          <Box key={task.id} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                <Box component="p" sx={{ fontWeight: 600 }}>{task.assessment}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {task.subject} - {task.class}
                </Box>
              </div>
              {task.pending > 0 && (
                <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Progress</Box>
                <Box component="span" sx={{ fontWeight: 500 }}>
                  {task.submitted}/{task.total}
                </Box>
              </Box>
              <Progress
                value={task.total > 0 ? (task.submitted / task.total) * 100 : 0}
                sx={{ height: 8 }}
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1 }}>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Due: {task.deadline}</Box>
              <Button
                size="sm"
                variant={task.pending > 0 ? "default" : "outline"}
                onClick={() => void navigate(`/teacher/grade-entry/${task.id}`)}
              >
                {task.pending > 0 ? "Grade Now" : "View"}
              </Button>
            </Box>
          </Box>
        ))}

        {tasks.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            No pending grading tasks
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
