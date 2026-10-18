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

import Box from "@mui/material/Box";

interface Workflow { id: string; name: string; description?: string; trigger_type?: string; is_enabled?: boolean; execution_count?: number; last_executed_at?: string | null; created_at: string }

export default function AutomationWorkflowsPage() {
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
  const activeWorkflows = typedWorkflows.filter(w => w.is_enabled);
  const totalExecutions = typedWorkflows.reduce((s, w) => s + (w.execution_count || 0), 0);

  const triggerColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { schedule: "secondary", event: "success", webhook: "secondary", manual: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Automation Workflows" description="Manage automated workflows" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <AutoFixHighIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedWorkflows.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PlayArrowIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeWorkflows.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Inactive</CardTitle>
            <PauseIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{typedWorkflows.length - activeWorkflows.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Executions</CardTitle>
            <AutoFixHighIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalExecutions.toLocaleString()}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Workflows</CardTitle><CardDescription>{typedWorkflows.length} workflows</CardDescription></CardHeader>
        <CardContent>
          {typedWorkflows.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Trigger</TableHead><TableHead sx={{ textAlign: 'center' }}>Executions</TableHead><TableHead>Last Run</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWorkflows.slice(0, 15).map((w) => (
                  <TableRow key={w.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{w.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={triggerColors[w.trigger_type || ""] || "outline"}>{w.trigger_type || "-"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{w.execution_count || 0}</TableCell>
                    <TableCell>{w.last_executed_at ? format(new Date(w.last_executed_at), "MMM d, h:mm a") : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge sx={w.is_enabled ? { bgcolor: 'success.light', color: 'success.dark' } : { bgcolor: 'grey.100', color: 'text.secondary' }}>{w.is_enabled ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center', display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                        <IconButton
                            size="small"
                            onClick={() => toggleWorkflow({ id: w.id, enabled: !w.is_enabled })}
                            aria-label={w.is_enabled ? "Pause workflow" : "Start workflow"}
                        >
                            {w.is_enabled ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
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
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AutoFixHighIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No workflows</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
