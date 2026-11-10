/**
 * Edit and Preview dialogs for EmailTemplatesManager
 */

import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Box from "@mui/material/Box";
import type { EmailTemplate } from "./TemplatesTable";
import {  } from "@mui/material";

interface EditTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: EmailTemplate | null;
  onTemplateChange: (template: EmailTemplate) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function EditTemplateDialog({
  open,
  onOpenChange,
  template,
  onTemplateChange,
  onSave,
  isSaving,
}: EditTemplateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>{template?.id.startsWith("template-") ? "New" : "Edit"} Template</DialogTitle>
        </DialogHeader>

        {template && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Name</Label>
                <Input
                  value={template.name}
                  onChange={(e) => onTemplateChange({ ...template, name: e.target.value })}
                  placeholder="Template name"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Type</Label>
                <Select
                  value={template.type}
                  onValueChange={(v) => onTemplateChange({ ...template, type: v as EmailTemplate["type"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="push">Push Notification</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>

            {template.type === "email" && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Subject</Label>
                <Input
                  value={template.subject}
                  onChange={(e) => onTemplateChange({ ...template, subject: e.target.value })}
                  placeholder="Email subject"
                />
              </Box>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Body</Label>
              <Textarea
                value={template.body}
                onChange={(e) => onTemplateChange({ ...template, body: e.target.value })}
                placeholder="Template body. Use {{variable}} for dynamic content."
                rows={8}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Available variables: {"{{user_name}}"}, {"{{school_name}}"}, {"{{student_name}}"}, {"{{amount}}"}, {"{{date}}"}
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Category</Label>
                <Select
                  value={template.category}
                  onValueChange={(v) => onTemplateChange({ ...template, category: v as EmailTemplate["category"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">System</SelectItem>
                    <SelectItem value="billing">Billing</SelectItem>
                    <SelectItem value="notification">Notification</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 3 }}>
                <Box component="input"
                  type="checkbox"
                  id="is_active"
                  checked={template.is_active}
                  onChange={(e) => onTemplateChange({ ...template, is_active: e.target.checked })}
                  sx={{ height: 16, width: 16 }}
                  aria-label="Template active status"
                />
                <Label htmlFor="is_active">Active</Label>
              </Box>
            </Box>
          </Box>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Save Template
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PreviewTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: EmailTemplate | null;
}

export function PreviewTemplateDialog({ open, onOpenChange, template }: PreviewTemplateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Template Preview</DialogTitle>
          <DialogDescription>{template?.name}</DialogDescription>
        </DialogHeader>
        {template && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {template.type === "email" && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Subject</Label>
                <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>{template.subject}</Box>
              </Box>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Body</Label>
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, whiteSpace: 'pre-wrap' }}>{template.body}</Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Variables</Label>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {template.variables.map((v) => (
                  <Badge key={v} variant="outline">
                    {`{{${v}}}`}
                  </Badge>
                ))}
              </Box>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
