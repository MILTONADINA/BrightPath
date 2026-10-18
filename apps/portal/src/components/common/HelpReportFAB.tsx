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
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import { createITTicket } from "@/lib/api/itSupport";
import { Box } from "@mui/material";

// Map the user-facing category to a concise ticket title.
const CATEGORY_TITLES: Record<string, string> = {
  bug: "Bug Report",
  feature: "Feature Request",
  help: "Need Help",
  billing: "Billing Question",
  other: "Support Request",
};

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

    if (!profile?.tenant_id) {
      toast({
        title: "Not signed in",
        description: "You must be signed in to submit a support ticket.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    // Capture context to append to the ticket so support can triage.
    const context = {
      route: window.location.pathname,
      tenant_id: profile.tenant_id,
      user_id: profile.id,
      timestamp: new Date().toISOString(),
      correlation_id: crypto.randomUUID(),
      user_agent: navigator.userAgent,
    };

    const fullDescription = `${description.trim()}\n\n---\nContext: ${JSON.stringify(context)}`;

    try {
      const ticket = await createITTicket(profile.tenant_id, {
        title: CATEGORY_TITLES[category] ?? "Support Request",
        description: fullDescription,
        category,
        priority: category === "billing" ? "high" : "normal",
        // requested_by is server-derived from the JWT (anti-spoof); the
        // requester id is also preserved in the appended context JSON above.
      });

      setTicketId(ticket.id);
      toast({
        title: "Ticket submitted",
        description: `Your ticket ID is ${ticket.id}. We'll respond within 24 hours.`,
      });

      setDescription("");
      setCategory("");
    } catch (error) {
      prodConsole.error("Support ticket submission failed:", error);
      toast({
        title: "Submission failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not submit your ticket. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
         sx={{ position: 'fixed', bottom: { sm: 24 }, right: { sm: 24 }, height: 56, width: 56, borderRadius: '50%', boxShadow: 3, zIndex: 50 }}
        size="icon"
        aria-label="Help & Support"
      >
        <HelpIcon sx={{ height: 24, width: 24 }} />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Help &amp; Support</DialogTitle>
            <DialogDescription>
              Report an issue or request assistance. We typically respond within 24 hours.
            </DialogDescription>
          </DialogHeader>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {ticketId && (
              <Box sx={{ borderRadius: 2, border: 1, borderColor: 'success.main', bgcolor: 'success.light', opacity: 0.9, p: 2 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Ticket Created</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                  Your ticket ID: <strong>{ticketId}</strong>
                </Box>
              </Box>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe your issue or question..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
              />
            </Box>

            <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 1.5, fontSize: '0.75rem', color: 'text.secondary' }}>
              <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>Context automatically included:</Box>
              <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <li>Current page: {window.location.pathname}</li>
                <li>Tenant ID: {profile?.tenant_id || "N/A"}</li>
                <li>Session information</li>
              </Box>
            </Box>

            <Button
              onClick={() => { void handleSubmit(); /* handleSubmit catches its own errors */ }}
              disabled={isSubmitting || !category || !description.trim()}
              sx={{ width: '100%' }}
            >
              {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Submit Ticket
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  );
}
