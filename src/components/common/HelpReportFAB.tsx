import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import HelpIcon from "@mui/icons-material/Help";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";

export function HelpReportFAB() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const { toast } = useToast();
  const { profile } = useAuth();

  const handleSubmit = async () => {
    if (!description.trim() || !category) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    // Generate ticket ID
    const randomId = crypto.randomUUID().slice(0, 8).toUpperCase();
    const newTicketId = `TICKET-${Date.now()}-${randomId}`;

    // Capture context
    const context = {
      route: window.location.pathname,
      tenant_id: profile?.tenant_id,
      user_id: profile?.id,
      timestamp: new Date().toISOString(),
      correlation_id: crypto.randomUUID(),
      user_agent: navigator.userAgent,
    };

    // Simulate ticket submission (replace with actual API call)
    await new Promise(resolve => setTimeout(resolve, 1500));

    prodConsole.log("Support Ticket:", {
      id: newTicketId,
      category,
      description,
      context,
    });

    setTicketId(newTicketId);
    toast({
      title: "Ticket submitted",
      description: `Your ticket ID is ${newTicketId}. We'll respond within 24 hours.`,
    });

    setDescription("");
    setCategory("");
    setIsSubmitting(false);
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 h-14 w-14 rounded-full shadow-lg z-50 touch-manipulation"
        size="icon"
        aria-label="Help & Support"
      >
        <HelpIcon className="h-6 w-6" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Help & Support</DialogTitle>
            <DialogDescription>
              Report an issue or request assistance. We typically respond within 24 hours.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {ticketId && (
              <div className="rounded-lg bg-success/10 border border-success p-4">
                <p className="text-sm font-medium">Ticket Created</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Your ticket ID: <strong>{ticketId}</strong>
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bug">Bug Report</SelectItem>
                  <SelectItem value="feature">Feature Request</SelectItem>
                  <SelectItem value="help">Need Help</SelectItem>
                  <SelectItem value="billing">Billing Question</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe your issue or question..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
              />
            </div>

            <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              <p className="font-medium mb-1">Context automatically included:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Current page: {window.location.pathname}</li>
                <li>Tenant ID: {profile?.tenant_id || "N/A"}</li>
                <li>Session information</li>
              </ul>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !category || !description.trim()}
              className="w-full"
            >
              {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Submit Ticket
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
