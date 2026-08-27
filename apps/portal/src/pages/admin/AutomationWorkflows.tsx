/** Manage automated workflows for school operations. */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import SettingsIcon from "@mui/icons-material/Settings";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAutomationWorkflows, type AutomationWorkflow } from "@/hooks/useAutomationWorkflows";
import { AutomationWorkflowCard } from "./AutomationWorkflowCard";
import { ConfigureWorkflowDialog } from "./ConfigureWorkflowDialog";

import Box from "@mui/material/Box";

// Values MUST match backend WorkflowTriggerType enum (event|schedule|manual).
const triggerTypes: { value: AutomationWorkflow["trigger_type"]; label: string }[] = [
  { value: "schedule", label: "Scheduled (Cron)" },
  { value: "event", label: "Event Trigger" },
  { value: "manual", label: "Manual" },
];

export default function AutomationWorkflows() {

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteWorkflowId, setDeleteWorkflowId] = useState<string | null>(null);
  const [configureWorkflowId, setConfigureWorkflowId] = useState<string | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    trigger_type: AutomationWorkflow["trigger_type"];
  }>({
    name: "",
    description: "",
    trigger_type: "schedule",
  });

  const {
    workflows,
    isLoading,
    createWorkflow,
    updateWorkflow,
    toggleWorkflow,
    deleteWorkflow,
    error, refetch,
  } = useAutomationWorkflows();

  const configureWorkflow =
    workflows?.find((w) => w.id === configureWorkflowId) ?? null;

  const handleSaveConfigure = (input: {
    id: string;
    name: string;
    description: string;
    trigger_type: AutomationWorkflow["trigger_type"];
  }) => {
    updateWorkflow(input);
    setConfigureWorkflowId(null);
  };

  const handleCreate = () => {
    if (!formData.name || !formData.trigger_type) {
      return;
    }

    createWorkflow({
      name: formData.name,
      description: formData.description,
      trigger_type: formData.trigger_type,
      trigger_config: {},
      actions: [],
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const handleToggle = (id: string, nextEnabled: boolean) => {
    toggleWorkflow({ id, enabled: nextEnabled });
  };

  const handleDelete = () => {
    if (deleteWorkflowId) {
      deleteWorkflow(deleteWorkflowId);
      setDeleteWorkflowId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      trigger_type: "schedule",
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // INV-TRUTH-001: query failure is distinct from a genuine empty workflow list.
  if (error) {
    return (
      <ErrorState error={error} title="Failed to load" message="Please try again or contact support." retry={() => { void refetch(); }} />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Automation Workflows"
        description="Create and manage automated workflows for school operations"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Workflows</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{workflows?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Active</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {workflows?.filter((w) => w.is_enabled).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Executions</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>
              {workflows?.reduce((sum, w) => sum + w.execution_count, 0) || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={() => setIsCreateDialogOpen(true)} aria-label="Create new workflow">
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Workflow
        </Button>
      </Box>

      {/* Workflows Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {workflows && workflows.length > 0 ? (
          workflows.map((workflow) => (
            <AutomationWorkflowCard
              key={workflow.id}
              workflow={workflow}
              onToggle={handleToggle}
              onDelete={(id) => setDeleteWorkflowId(id)}
              onConfigure={(id) => setConfigureWorkflowId(id)}
            />
          ))
        ) : (
          <Box sx={{ gridColumn: '1 / -1', textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <SettingsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No automation workflows yet</p>
            <Button
              variant="outline"
              sx={{ mt: 2 }}
              onClick={() => setIsCreateDialogOpen(true)}
              aria-label="Create your first workflow"
            >
              Create your first workflow
            </Button>
          </Box>
        )}
      </Box>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Create Automation Workflow</DialogTitle>
            <DialogDescription>
              Set up a new automated workflow for your school
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Workflow Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Daily Attendance Report"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What does this workflow do?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="trigger">Trigger Type</Label>
              <Select
                value={formData.trigger_type}
                onValueChange={(value) => {
                  const trigger = triggerTypes.find((type) => type.value === value);
                  if (trigger) setFormData({ ...formData, trigger_type: trigger.value });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {triggerTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)} aria-label="Cancel creation">
              Cancel
            </Button>
            <Button onClick={handleCreate} aria-label="Confirm create workflow">Create Workflow</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Configure Dialog */}
      <ConfigureWorkflowDialog
        workflow={configureWorkflow}
        triggerTypes={triggerTypes}
        onClose={() => setConfigureWorkflowId(null)}
        onSave={handleSaveConfigure}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteWorkflowId} onOpenChange={() => setDeleteWorkflowId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Workflow?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              workflow and its execution history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction color="error" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
