import React from "react";
import { Button } from "@/components/ui/button";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Box from "@mui/material/Box";
import type { CommunicationTemplate } from "@/types/communication";

export interface TemplateFormData {
  template_name: string;
  template_type: CommunicationTemplate["template_type"];
  subject_template: string;
  body_template: string;
  default_channels: string[];
  requires_approval: boolean;
  is_active: boolean;
}

interface CreateTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: TemplateFormData;
  setFormData: React.Dispatch<React.SetStateAction<TemplateFormData>>;
  templateTypes: { id: CommunicationTemplate["template_type"]; label: string }[];
  channels: string[];
  channelIcons: Record<string, React.ElementType>;
  onSubmit: () => void;
  isCreating: boolean;
  toggleChannel: (channel: string) => void;
}

export function CreateTemplateDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  templateTypes,
  channels,
  channelIcons,
  onSubmit,
  isCreating,
  toggleChannel,
}: CreateTemplateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
        <DialogHeader>
          <DialogTitle>Create Template</DialogTitle>
          <DialogDescription>
            Create a new standardized message template
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2, maxHeight: '60vh', overflowY: 'auto' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Template Name *</Label>
            <Input
              id="name"
              placeholder="e.g., Monthly Fee Reminder"
              value={formData.template_name}
              onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="type">Template Type</Label>
            <Select
              value={formData.template_type}
              onValueChange={(value) => {
                const type = templateTypes.find((candidate) => candidate.id === value);
                if (type) setFormData({ ...formData, template_type: type.id });
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templateTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="subject">Subject (for email)</Label>
            <Input
              id="subject"
              placeholder="e.g., Fee Payment Reminder for {{student_name}}"
              value={formData.subject_template}
              onChange={(e) => setFormData({ ...formData, subject_template: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="body">Message Body *</Label>
            <Textarea
              id="body"
              placeholder="Use {{variables}} for dynamic content"
              rows={4}
              value={formData.body_template}
              onChange={(e) => setFormData({ ...formData, body_template: e.target.value })}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Available variables: {"{{student_name}}"}, {"{{parent_name}}"}, {"{{amount}}"}, {"{{due_date}}"}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Default Channels</Label>
            <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
              {channels.map((channel) => {
                const Icon = channelIcons[channel];
                return (
                  <Box key={channel} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Checkbox
                      id={channel}
                      checked={formData.default_channels.includes(channel)}
                      onCheckedChange={() => toggleChannel(channel)}
                    />
                    <Label htmlFor={channel} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem' }}>
                      <Icon sx={{ height: 16, width: 16 }} />
                      <Box component="span" sx={{ textTransform: 'capitalize' }}>{channel}</Box>
                    </Label>
                  </Box>
                );
              })}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Checkbox
              id="approval"
              checked={formData.requires_approval}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, requires_approval: !!checked })
              }
            />
            <Label htmlFor="approval" sx={{ fontSize: '0.875rem' }}>
              Require approval before sending
            </Label>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} aria-label="Cancel creation">
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isCreating} aria-label="Confirm create template">
            {isCreating ? "Creating..." : "Create Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
