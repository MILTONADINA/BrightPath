/**
 * Configure Workflow Dialog
 * Edits an existing automation workflow's name, description and trigger,
 * persisting via the real updateWorkflow mutation.
 */

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import type { AutomationWorkflow } from "@/hooks/useAutomationWorkflows";

type WorkflowTriggerType = AutomationWorkflow["trigger_type"];

export interface ConfigurableWorkflow {
  id: string;
  name: string;
  description?: string;
  trigger_type: WorkflowTriggerType;
}

interface ConfigureWorkflowDialogProps {
  workflow: ConfigurableWorkflow | null;
  triggerTypes: { value: WorkflowTriggerType; label: string }[];
  onClose: () => void;
  onSave: (input: { id: string; name: string; description: string; trigger_type: WorkflowTriggerType }) => void;
}

export function ConfigureWorkflowDialog({
  workflow,
  triggerTypes,
  onClose,
  onSave,
}: ConfigureWorkflowDialogProps) {
  const [form, setForm] = useState<{
    name: string;
    description: string;
    trigger_type: WorkflowTriggerType;
  }>({ name: "", description: "", trigger_type: "schedule" });

  useEffect(() => {
    if (workflow) {
      setForm({
        name: workflow.name ?? "",
        description: workflow.description ?? "",
        trigger_type: workflow.trigger_type ?? "schedule",
      });
    }
  }, [workflow]);

  const handleSave = () => {
    if (!workflow || !form.name) return;
    onSave({
      id: workflow.id,
      name: form.name,
      description: form.description,
      trigger_type: form.trigger_type,
    });
  };

  return (
    <Dialog open={!!workflow} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent sx={{ maxWidth: { sm: "500px" } }}>
        <DialogHeader>
          <DialogTitle>Configure Workflow</DialogTitle>
          <DialogDescription>
            Update this automation workflow&apos;s name, description and trigger
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "grid", gap: 2, py: 2 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="config-name">Workflow Name *</Label>
            <Input
              id="config-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="config-description">Description</Label>
            <Textarea
              id="config-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="config-trigger">Trigger Type</Label>
            <Select
              value={form.trigger_type}
              onValueChange={(value) => {
                const trigger = triggerTypes.find((type) => type.value === value);
                if (trigger) setForm({ ...form, trigger_type: trigger.value });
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
          <Button variant="outline" onClick={onClose} aria-label="Cancel configuration">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!form.name} aria-label="Save workflow configuration">
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
