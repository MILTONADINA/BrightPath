/**
 * Announcement Form Dialog
 * Create/edit dialog for global announcements
 */

import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Box from "@mui/material/Box";

interface AnnouncementFormData {
  title: string;
  message: string;
  type: "info" | "warning" | "error" | "success";
  priority: "low" | "medium" | "high";
  start_date: string;
  end_date: string;
  is_published: boolean;
}

interface AnnouncementFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: AnnouncementFormData;
  onFormDataChange: (data: AnnouncementFormData) => void;
  onSave: () => void;
  isSaving: boolean;
  isEditing: boolean;
}

export function AnnouncementFormDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSave,
  isSaving,
  isEditing,
}: AnnouncementFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Announcement" : "Create Announcement"}
          </DialogTitle>
          <DialogDescription>
            Create a global announcement that will be visible to all users
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Title *</Label>
            <Input
              value={formData.title}
              onChange={(e) => onFormDataChange({ ...formData, title: e.target.value })}
              placeholder="Enter announcement title"
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Message *</Label>
            <Textarea
              value={formData.message}
              onChange={(e) => onFormDataChange({ ...formData, message: e.target.value })}
              placeholder="Enter announcement message"
              rows={4}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Type</Label>
              <Select
                value={formData.type}
                onValueChange={(value) => onFormDataChange({ ...formData, type: value as "info" | "warning" | "error" | "success" })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Priority</Label>
              <Select
                value={formData.priority}
                onValueChange={(value) => onFormDataChange({ ...formData, priority: value as "low" | "medium" | "high" })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Start Date (Optional)</Label>
              <Input
                type="datetime-local"
                value={formData.start_date}
                onChange={(e) => onFormDataChange({ ...formData, start_date: e.target.value })}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>End Date (Optional)</Label>
              <Input
                type="datetime-local"
                value={formData.end_date}
                onChange={(e) => onFormDataChange({ ...formData, end_date: e.target.value })}
              />
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
