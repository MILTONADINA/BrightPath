/**
 * Webhook Create Dialog
 * Form dialog for creating a new webhook endpoint
 */

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const availableEvents = [
  { id: "student.created", label: "Student Created" },
  { id: "student.updated", label: "Student Updated" },
  { id: "enrollment.created", label: "Enrollment Created" },
  { id: "payment.received", label: "Payment Received" },
  { id: "grade.published", label: "Grade Published" },
  { id: "attendance.marked", label: "Attendance Marked" },
];

interface WebhookFormData {
  name: string;
  url: string;
  secret: string;
  events: string[];
}

interface WebhookCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: WebhookFormData;
  onFormDataChange: (data: WebhookFormData) => void;
  onSubmit: () => void;
}

export function WebhookCreateDialog({ open, onOpenChange, formData, onFormDataChange, onSubmit }: WebhookCreateDialogProps) {
  const toggleEvent = (eventId: string) => {
    onFormDataChange({
      ...formData,
      events: formData.events.includes(eventId)
        ? formData.events.filter((e) => e !== eventId)
        : [...formData.events, eventId],
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Add Webhook Endpoint</DialogTitle>
          <DialogDescription>
            Configure a new webhook to receive event notifications
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Endpoint Name *</Label>
            <Input
              id="name"
              placeholder="e.g., SIS Integration"
              value={formData.name}
              onChange={(e) => onFormDataChange({ ...formData, name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="url">Webhook URL *</Label>
            <Input
              id="url"
              type="url"
              placeholder="https://your-server.com/webhook"
              value={formData.url}
              onChange={(e) => onFormDataChange({ ...formData, url: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="secret">Signing Secret</Label>
            <Input
              id="secret"
              type="password"
              placeholder="Optional secret for signature verification"
              value={formData.secret}
              onChange={(e) => onFormDataChange({ ...formData, secret: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Events *</Label>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mt: 1 }}>
              {availableEvents.map((event) => (
                <Box key={event.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Checkbox
                    id={event.id}
                    checked={formData.events.includes(event.id)}
                    onCheckedChange={() => toggleEvent(event.id)}
                  />
                  <Box
                    component="label"
                    htmlFor={event.id}
                    sx={{ lineHeight: 1, fontSize: '0.875rem', fontWeight: 500, '&:disabled': { cursor: 'not-allowed', opacity: 0.7 } }}
                  >
                    {event.label}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit}>Add Webhook</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
