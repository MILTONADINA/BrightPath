import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import BoltIcon from "@mui/icons-material/Bolt";
import DeleteIcon from "@mui/icons-material/Delete";
import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAutomationWorkflows, type AutomationWorkflow } from "@/hooks/useAutomationWorkflows";
import { WorkflowFormDialog, type WorkflowFormValues } from "./WorkflowFormDialog";

export function AutomationWorkflowsTab() {
  const { workflows, isLoading, error, refetch, createWorkflow, updateWorkflow, toggleWorkflow, deleteWorkflow } =
    useAutomationWorkflows();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AutomationWorkflow | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<AutomationWorkflow | undefined>(undefined);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const openEdit = (workflow: AutomationWorkflow) => {
    setEditing(workflow);
    setFormOpen(true);
  };

  const handleSubmit = (values: WorkflowFormValues) => {
    if (editing) {
      updateWorkflow({
        id: editing.id,
        name: values.name,
        description: values.description,
        trigger_type: values.trigger_type,
        is_enabled: values.is_enabled,
      });
    } else {
      createWorkflow({
        name: values.name,
        description: values.description || undefined,
        trigger_type: values.trigger_type,
        is_enabled: values.is_enabled,
      });
    }
    setFormOpen(false);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Automation Workflows</CardTitle>
              <CardDescription>
                Set up automated actions based on triggers
              </CardDescription>
            </Box>
            <Button onClick={openCreate}>
              <AddIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
              Create Workflow
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading workflows...</Box>
          // INV-TRUTH-001: a rejected list request is not an empty workflow collection.
          ) : error ? (
            <ErrorState
              error={error}
              title="Failed to load automation workflows"
              message="Please try again or contact support."
              retry={() => { void refetch(); }}
            />
          ) : workflows && workflows.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {workflows.map((workflow) => (
                <Box key={workflow.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', gap: 1.5, flex: 1 }}>
                    <BoltIcon sx={{ height: '1.25rem', width: '1.25rem', color: 'text.secondary', mt: 0.5 }} />
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{workflow.name}</Box>
                        {workflow.is_enabled ? (
                          <Badge variant="secondary">Active</Badge>
                        ) : (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </Box>
                      {workflow.description && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                          {workflow.description}
                        </Box>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.75rem', color: 'text.secondary' }}>
                        <span>Trigger: {workflow.trigger_type}</span>
                      </Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Switch
                      checked={workflow.is_enabled}
                      onCheckedChange={(enabled) =>
                        toggleWorkflow({ id: workflow.id, enabled })
                      }
                    />
                    <Button size="sm" variant="outline" aria-label="Edit workflow" onClick={() => openEdit(workflow)}>
                      <SettingsIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                    <Button size="sm" variant="destructive" aria-label="Delete workflow" onClick={() => setPendingDelete(workflow)}>
                      <DeleteIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <BoltIcon sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No automation workflows</p>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Create workflows to automate repetitive tasks</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <WorkflowFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        workflow={editing}
        onSubmit={handleSubmit}
      />

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(undefined);
        }}
        title="Delete workflow"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.name}"? This action cannot be undone.`
            : undefined
        }
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDelete) deleteWorkflow(pendingDelete.id);
          setPendingDelete(undefined);
        }}
      />
    </Box>
  );
}
