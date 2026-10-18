/**
 * Webhook Edit Dialog
 * Form dialog for creating/editing webhook configurations
 */

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";

/**
 * INV-TRUTH-003: there is NO outgoing-webhook dispatcher in this monorepo.
 * The `webhooks` platform-settings key is read by exactly one backend consumer,
 * platform-webhook-test.service.ts, and that is the manual "Test" probe — it
 * reads `url` and `secret` and never looks at `events` or `is_active`. Nothing
 * enumerates configured webhooks on a domain event and POSTs to them, so an
 * event subscription and the Active switch capture intent and change no
 * delivery. INV-TRUTH-003 requires such controls to be removed or disabled,
 * not merely accompanied by a warning, so this dialog edits only the fields
 * consumed by the real manual probe: name, URL and signing secret.
 */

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
            <Alert variant="destructive" data-testid="webhook-events-not-applied">
              <AlertDescription>
                Manual probe only. BrightPath has no outgoing-webhook
                dispatcher: no domain event — an invoice paid, a tenant created —
                POSTs anywhere. Saving makes this URL and secret available to the
                manual Test button; it does not subscribe the endpoint to events.
              </AlertDescription>
            </Alert>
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
              <Label>Secret (optional)</Label>
              <Input
                type="password"
                value={editing.secret || ""}
                onChange={(e) => onEditingChange({ ...editing, secret: e.target.value })}
                placeholder="For signature verification"
              />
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
