/**
 * Webhook Edit Dialog
 * Form dialog for creating/editing webhook configurations
 */

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Box from "@mui/material/Box";

interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret?: string;
  is_active: boolean;
  failure_count: number;
  created_at: string;
}

const WEBHOOK_EVENTS = [
  { value: "tenant.created", label: "Tenant Created" },
  { value: "tenant.suspended", label: "Tenant Suspended" },
  { value: "subscription.created", label: "Subscription Created" },
  { value: "subscription.cancelled", label: "Subscription Cancelled" },
  { value: "payment.received", label: "Payment Received" },
  { value: "payment.failed", label: "Payment Failed" },
  { value: "user.created", label: "User Created" },
  { value: "support.ticket", label: "Support Ticket" },
];

interface WebhookEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: WebhookConfig | null;
  onEditingChange: (webhook: WebhookConfig | null) => void;
  onSave: (webhook: WebhookConfig) => void;
  isSaving: boolean;
}

export function WebhookEditDialog({
  open,
  onOpenChange,
  editing,
  onEditingChange,
  onSave,
  isSaving,
}: WebhookEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing?.id.includes("webhook-") ? "New" : "Edit"} Webhook</DialogTitle>
        </DialogHeader>
        {editing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Name</Label>
              <Input
                value={editing.name}
                onChange={(e) => onEditingChange({ ...editing, name: e.target.value })}
                placeholder="Slack Notifications"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>URL</Label>
              <Input
                value={editing.url}
                onChange={(e) => onEditingChange({ ...editing, url: e.target.value })}
                placeholder="https://hooks.slack.com/..."
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Events</Label>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {WEBHOOK_EVENTS.map((event) => (
                  <Badge
                    key={event.value}
                    variant={editing.events.includes(event.value) ? "default" : "outline"}
                    sx={{ cursor: 'pointer' }}
                    onClick={() => {
                      const events = editing.events.includes(event.value)
                        ? editing.events.filter(e => e !== event.value)
                        : [...editing.events, event.value];
                      onEditingChange({ ...editing, events });
                    }}
                  >
                    {event.label}
                  </Badge>
                ))}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Secret (optional)</Label>
              <Input
                type="password"
                value={editing.secret || ""}
                onChange={(e) => onEditingChange({ ...editing, secret: e.target.value })}
                placeholder="For signature verification"
              />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Switch
                checked={editing.is_active}
                onCheckedChange={(v) => onEditingChange({ ...editing, is_active: v })}
              />
              <Label>Active</Label>
            </Box>
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => editing && onSave(editing)} disabled={isSaving}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
