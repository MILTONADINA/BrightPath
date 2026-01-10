/**
 * Automation Workflows Manager
 * View and manage automation workflows
 */

import AutomationIcon from "@mui/icons-material/AutoMode";
import { ErrorState } from "@/components/shared/ErrorState";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import HistoryIcon from "@mui/icons-material/History";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAutomationWorkflows } from "@/hooks/useAutomationWorkflows";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Workflow { id: string; name: string; description?: string; trigger_type: string; is_active: boolean; execution_count: number; last_executed_at?: string; created_at: string; }

export default function AutomationWorkflowsManager() {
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
  const active = typedWorkflows.filter(w => w.is_active);
  const totalExecutions = typedWorkflows.reduce((s, w) => s + (w.execution_count || 0), 0);

  const triggerColors: Record<string, string> = { schedule: "bg-blue-100 text-blue-800", event: "bg-purple-100 text-purple-800", manual: "bg-gray-100 text-gray-800", webhook: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Automation Workflows Manager" description="View and manage automation workflows" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Workflows</CardTitle>
            <AutomationIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedWorkflows.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <PlayArrowIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Paused</CardTitle>
            <PauseIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{typedWorkflows.length - active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Executions</CardTitle>
            <HistoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalExecutions}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Workflows</CardTitle><CardDescription>{typedWorkflows.length} workflows</CardDescription></CardHeader>
        <CardContent>
          {typedWorkflows.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Trigger</TableHead><TableHead className="text-center">Executions</TableHead><TableHead>Last Run</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWorkflows.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>
                      <div className="font-medium">{w.name}</div>
                      {w.description && <p className="text-sm text-muted-foreground">{w.description.slice(0, 50)}</p>}
                    </TableCell>
                    <TableCell><Badge className={triggerColors[w.trigger_type] || ""}>{w.trigger_type}</Badge></TableCell>
                    <TableCell className="text-center">{w.execution_count || 0}</TableCell>
                    <TableCell>{w.last_executed_at ? format(new Date(w.last_executed_at), "MMM d, yyyy") : "Never"}</TableCell>
                    <TableCell className="text-center">
                      <Switch checked={w.is_active} onCheckedChange={(checked) => toggleWorkflow({ id: w.id, is_active: checked })} aria-label={`Toggle workflow ${w.name}`} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="destructive" onClick={() => deleteWorkflow(w.id)} aria-label={`Delete workflow ${w.name}`}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><AutomationIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No workflows</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
