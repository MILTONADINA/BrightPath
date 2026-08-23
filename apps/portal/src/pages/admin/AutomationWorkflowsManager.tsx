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

import Box from "@mui/material/Box";

interface Workflow { id: string; name: string; description?: string; trigger_type: string; is_enabled: boolean; execution_count: number; last_executed_at?: string; created_at: string; }

export default function AutomationWorkflowsManager() {

  const { workflows, isLoading, toggleWorkflow, deleteWorkflow, error, refetch } = useAutomationWorkflows();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // INV-TRUTH-001: failed workflow reads remain distinct from and retryable before empty KPIs.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void refetch(); }}
      />
    );
  }
  const typedWorkflows = (workflows || []) as Workflow[];
  const active = typedWorkflows.filter(w => w.is_enabled);
  const totalExecutions = typedWorkflows.reduce((s, w) => s + (w.execution_count || 0), 0);

  const triggerColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { schedule: "secondary", event: "secondary", manual: "outline", webhook: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Automation Workflows Manager" description="View and manage automation workflows" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Workflows</CardTitle>
            <AutomationIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedWorkflows.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PlayArrowIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Paused</CardTitle>
            <PauseIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedWorkflows.length - active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Executions</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalExecutions}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Workflows</CardTitle><CardDescription>{typedWorkflows.length} workflows</CardDescription></CardHeader>
        <CardContent>
          {typedWorkflows.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Trigger</TableHead><TableHead sx={{ textAlign: 'center' }}>Executions</TableHead><TableHead>Last Run</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWorkflows.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>
                      <Box sx={{ fontWeight: 500 }}>{w.name}</Box>
                      {w.description && <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{w.description.slice(0, 50)}</Box>}
                    </TableCell>
                    <TableCell><Badge variant={triggerColors[w.trigger_type] || "outline"}>{w.trigger_type}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{w.execution_count || 0}</TableCell>
                    <TableCell>{w.last_executed_at ? format(new Date(w.last_executed_at), "MMM d, yyyy") : "Never"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Switch checked={w.is_enabled} onCheckedChange={(enabled) => toggleWorkflow({ id: w.id, enabled })} aria-label={`Toggle workflow ${w.name}`} />
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="destructive" onClick={() => deleteWorkflow(w.id)} aria-label={`Delete workflow ${w.name}`}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AutomationIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No workflows</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
