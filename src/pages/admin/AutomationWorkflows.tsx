/**
 * Automation Workflows
 * Manage automated workflows for school operations
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import DeleteIcon from "@mui/icons-material/Delete";
import SettingsIcon from "@mui/icons-material/Settings";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { IconButton, Tooltip } from "@mui/material";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAutomationWorkflows } from "@/hooks/useAutomationWorkflows";
import { format, formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const triggerTypes = [
  { value: "schedule", label: "Scheduled (Cron)" },
  { value: "event", label: "Event Trigger" },
  { value: "webhook", label: "Webhook" },
  { value: "threshold", label: "Threshold Exceeded" },
];

const triggerColors: Record<string, string> = {
  schedule: "bg-blue-100 text-blue-800",
  event: "bg-purple-100 text-purple-800",
  webhook: "bg-green-100 text-green-800",
  threshold: "bg-orange-100 text-orange-800",
};

export default function AutomationWorkflows() {
  const { t } = useTranslation('pages');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteWorkflowId, setDeleteWorkflowId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    trigger_type: "schedule",
  });

  const {
    workflows,
    isLoading,
    createWorkflow,
    toggleWorkflow,
    deleteWorkflow,
  } = useAutomationWorkflows();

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

  const handleToggle = (id: string, currentState: boolean) => {
    toggleWorkflow({ id, is_active: !currentState });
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
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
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
              {workflows?.filter((w) => w.is_active).length || 0}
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
            <Card key={workflow.id} sx={{ position: 'relative' }}>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div>
                    <CardTitle sx={{ fontSize: '1rem' }}>{workflow.name}</CardTitle>
                    <CardDescription sx={{ mt: 0.5 }}>
                      {workflow.description || "No description"}
                    </CardDescription>
                  </div>
                  <Switch
                    checked={workflow.is_active}
                    onCheckedChange={() => handleToggle(workflow.id, workflow.is_active)}
                    aria-label={`Toggle workflow ${workflow.name}`}
                  />
                </Box>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Badge className={triggerColors[workflow.trigger_type] || "bg-gray-100"}>
                    {workflow.trigger_type}
                  </Badge>
                  <Badge variant={workflow.is_active ? "default" : "secondary"}>
                    {workflow.is_active ? (
                      <><PlayArrowIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> Active</>
                    ) : (
                      <><PauseIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> Inactive</>
                    )}
                  </Badge>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Executions:</span>
                    <Box component="span" sx={{ fontWeight: 500 }}>{workflow.execution_count}</Box>
                  </Box>
                  {workflow.last_executed_at && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Last run:</span>
                      <span>
                        {formatDistanceToNow(new Date(workflow.last_executed_at), {
                          addSuffix: true,
                        })}
                      </span>
                    </Box>
                  )}
                </Box>

                <Box sx={{ display: 'flex', gap: 1, pt: 1, alignItems: 'center' }}>
                  <Button variant="outline" size="sm" sx={{ flex: 1 }} aria-label={`Configure workflow ${workflow.name}`}>
                    <SettingsIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                    Configure
                  </Button>
                  <Tooltip title="Delete Workflow">
                    <IconButton
                      size="small"
                      sx={{ color: 'error.main' }}
                      onClick={() => setDeleteWorkflowId(workflow.id)}
                      aria-label="Delete workflow"
                      color="error"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </CardContent>
            </Card>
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
                onValueChange={(value) => setFormData({ ...formData, trigger_type: value })}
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
            <AlertDialogAction
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
