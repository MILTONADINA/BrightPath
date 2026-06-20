import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AutomationWorkflow } from "@/hooks/useAutomationWorkflows";

export interface WorkflowFormValues {
  name: string;
  description: string;
  trigger_type: AutomationWorkflow["trigger_type"];
  is_enabled: boolean;
}

interface WorkflowFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided the dialog edits this workflow; otherwise it creates a new one. */
  workflow?: AutomationWorkflow;
  isSaving?: boolean;
  onSubmit: (values: WorkflowFormValues) => void;
}

const TRIGGER_TYPES: Array<{ value: AutomationWorkflow["trigger_type"]; label: string }> = [
  { value: "event", label: "Event" },
  { value: "schedule", label: "Schedule" },
  { value: "manual", label: "Manual" },
];

const emptyForm: WorkflowFormValues = {
  name: "",
  description: "",
  trigger_type: "event",
  is_enabled: true,
};

export function WorkflowFormDialog({
  open,
  onOpenChange,
  workflow,
  isSaving = false,
  onSubmit,
}: WorkflowFormDialogProps) {
  const isEdit = Boolean(workflow);
  const [form, setForm] = useState<WorkflowFormValues>(emptyForm);

  useEffect(() => {
    if (!open) return;
    if (workflow) {
      setForm({
        name: workflow.name,
        description: workflow.description ?? "",
        trigger_type: workflow.trigger_type,
        is_enabled: workflow.is_enabled,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, workflow]);

  const handleSubmit = () => {
    onSubmit({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '36rem' }}>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Workflow" : "Create Workflow"}</DialogTitle>
          <DialogDescription>
            Set up an automated action that runs when its trigger fires.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Label htmlFor="workflow-name">Name</Label>
            <Input
              id="workflow-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Notify parents on absence"
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Label htmlFor="workflow-description">Description</Label>
            <Textarea
              id="workflow-description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Optional"
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Label htmlFor="workflow-trigger">Trigger type</Label>
            <Select
              value={form.trigger_type}
              onValueChange={(value) =>
                setForm((f) => ({
                  ...f,
                  trigger_type: value as AutomationWorkflow["trigger_type"],
                }))
              }
            >
              <SelectTrigger id="workflow-trigger" aria-label="Trigger type">
                <SelectValue placeholder="Select a trigger" />
              </SelectTrigger>
              <SelectContent>
                {TRIGGER_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="workflow-enabled">Enabled</Label>
            <Switch
              id="workflow-enabled"
              checked={form.is_enabled}
              onCheckedChange={(checked) => setForm((f) => ({ ...f, is_enabled: checked }))}
            />
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSaving || form.name.trim().length === 0}>
            {isSaving ? "Saving..." : isEdit ? "Save Changes" : "Create Workflow"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
