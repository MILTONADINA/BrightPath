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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Automation Workflows"
        description="Create and manage automated workflows for school operations"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Workflows</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{workflows?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {workflows?.filter((w) => w.is_active).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Executions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-600">
              {workflows?.reduce((sum, w) => sum + w.execution_count, 0) || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex justify-end">
        <Button onClick={() => setIsCreateDialogOpen(true)} aria-label="Create new workflow">
          <AddIcon className="mr-2 h-4 w-4" />
          Create Workflow
        </Button>
      </div>

      {/* Workflows Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {workflows && workflows.length > 0 ? (
          workflows.map((workflow) => (
            <Card key={workflow.id} className="relative">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{workflow.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {workflow.description || "No description"}
                    </CardDescription>
                  </div>
                  <Switch
                    checked={workflow.is_active}
                    onCheckedChange={() => handleToggle(workflow.id, workflow.is_active)}
                    aria-label={`Toggle workflow ${workflow.name}`}
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge className={triggerColors[workflow.trigger_type] || "bg-gray-100"}>
                    {workflow.trigger_type}
                  </Badge>
                  <Badge variant={workflow.is_active ? "default" : "secondary"}>
                    {workflow.is_active ? (
                      <><PlayArrowIcon className="h-3 w-3 mr-1" /> Active</>
                    ) : (
                      <><PauseIcon className="h-3 w-3 mr-1" /> Inactive</>
                    )}
                  </Badge>
                </div>

                <div className="space-y-1 text-sm text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Executions:</span>
                    <span className="font-medium">{workflow.execution_count}</span>
                  </div>
                  {workflow.last_executed_at && (
                    <div className="flex justify-between">
                      <span>Last run:</span>
                      <span>
                        {formatDistanceToNow(new Date(workflow.last_executed_at), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2 items-center">
                  <Button variant="outline" size="sm" className="flex-1" aria-label={`Configure workflow ${workflow.name}`}>
                    <SettingsIcon className="h-4 w-4 mr-1" />
                    Configure
                  </Button>
                  <Tooltip title="Delete Workflow">
                    <IconButton
                      size="small"
                      className="text-destructive"
                      onClick={() => setDeleteWorkflowId(workflow.id)}
                      aria-label="Delete workflow"
                      color="error"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            <SettingsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No automation workflows yet</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setIsCreateDialogOpen(true)}
              aria-label="Create your first workflow"
            >
              Create your first workflow
            </Button>
          </div>
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create Automation Workflow</DialogTitle>
            <DialogDescription>
              Set up a new automated workflow for your school
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Workflow Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Daily Attendance Report"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What does this workflow do?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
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
            </div>
          </div>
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
