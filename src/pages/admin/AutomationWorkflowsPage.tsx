/**
 * Automation Workflows Page
 * Manage automation workflows and triggers
 */

import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import { ErrorState } from "@/components/shared/ErrorState";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@mui/material";
import { useAutomationWorkflows } from "@/hooks/useAutomationWorkflows";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Workflow { id: string; name: string; description?: string; trigger_type?: string; is_active?: boolean; execution_count?: number; last_executed_at?: string; created_at: string }

export default function AutomationWorkflowsPage() {
  const { t } = useTranslation('pages');
  const { workflows, isLoading, toggleWorkflow, deleteWorkflow, error } = useAutomationWorkflows();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedWorkflows = (workflows || []) as Workflow[];
  const activeWorkflows = typedWorkflows.filter(w => w.is_active);
  const totalExecutions = typedWorkflows.reduce((s, w) => s + (w.execution_count || 0), 0);

  const triggerColors: Record<string, string> = { schedule: "bg-blue-100 text-blue-800", event: "bg-green-100 text-green-800", webhook: "bg-purple-100 text-purple-800", manual: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Automation Workflows" description="Manage automated workflows" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <AutoFixHighIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedWorkflows.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <PlayArrowIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeWorkflows.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Inactive</CardTitle>
            <PauseIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{typedWorkflows.length - activeWorkflows.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Executions</CardTitle>
            <AutoFixHighIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalExecutions.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Workflows</CardTitle><CardDescription>{typedWorkflows.length} workflows</CardDescription></CardHeader>
        <CardContent>
          {typedWorkflows.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Trigger</TableHead><TableHead className="text-center">Executions</TableHead><TableHead>Last Run</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWorkflows.slice(0, 15).map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-medium">{w.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{w.description || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={triggerColors[w.trigger_type || ""] || ""}>{w.trigger_type || "-"}</Badge></TableCell>
                    <TableCell className="text-center">{w.execution_count || 0}</TableCell>
                    <TableCell>{w.last_executed_at ? format(new Date(w.last_executed_at), "MMM d, h:mm a") : "-"}</TableCell>
                    <TableCell className="text-center">
                      <Badge className={w.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{w.is_active ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                    <TableCell className="text-center flex gap-1 justify-center">
                        <IconButton
                            size="small"
                            onClick={() => toggleWorkflow({ id: w.id, is_active: !w.is_active })}
                            aria-label={w.is_active ? "Pause workflow" : "Start workflow"}
                        >
                            {w.is_active ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
                        </IconButton>
                        <IconButton
                            size="small"
                            onClick={() => deleteWorkflow(w.id)}
                            color="error"
                            aria-label="Delete workflow"
                        >
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><AutoFixHighIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No workflows</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
