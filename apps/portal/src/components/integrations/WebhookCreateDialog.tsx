import { useState } from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const AVAILABLE_EVENTS = [
  "student.created",
  "student.updated",
  "grade.published",
  "attendance.recorded",
  "payment.received",
  "invoice.issued",
] as const;

export interface WebhookCreateValues {
  name: string;
  url: string;
  events: string[];
  secret: string;
}

interface WebhookCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: WebhookCreateValues) => void;
}

export function WebhookCreateDialog({ open, onOpenChange, onSubmit }: WebhookCreateDialogProps) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>([]);

  const reset = () => {
    setName("");
    setUrl("");
    setSecret("");
    setEvents([]);
  };

  const handleClose = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const toggleEvent = (event: string) => {
    setEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event],
    );
  };

  const canSubmit = name.trim() !== "" && url.trim() !== "" && events.length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({ name: name.trim(), url: url.trim(), events, secret: secret.trim() });
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent aria-labelledby="webhook-create-title">
        <DialogHeader>
          <DialogTitle id="webhook-create-title">Add Webhook</DialogTitle>
          <DialogDescription>
            Register an endpoint to receive real-time event notifications.
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, px: 3, py: 1 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Label htmlFor="webhook-name">Name</Label>
            <Input
              id="webhook-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My integration"
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Label htmlFor="webhook-url">Endpoint URL</Label>
            <Input
              id="webhook-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/webhooks/brightpath"
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Label htmlFor="webhook-secret">Signing Secret (optional)</Label>
            <Input
              id="webhook-secret"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="whsec_..."
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Label>Events</Label>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {AVAILABLE_EVENTS.map((event) => {
                const selected = events.includes(event);
                return (
                  <Button
                    key={event}
                    type="button"
                    size="sm"
                    variant={selected ? "default" : "outline"}
                    onClick={() => toggleEvent(event)}
                    aria-pressed={selected}
                  >
                    {event}
                  </Button>
                );
              })}
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={!canSubmit}>
            Create Webhook
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
