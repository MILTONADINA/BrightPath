/**
 * Support Tickets - Reply Dialog
 */

import CircularProgress from "@mui/material/CircularProgress";
import EmailIcon from "@mui/icons-material/Email";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Box from "@mui/material/Box";

interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  created_by: string;
  responses: Array<{
    message: string;
    created_at: string;
    is_admin: boolean;
  }>;
}

const QUICK_RESPONSES = [
  "Thank you for contacting support. We're looking into this issue and will get back to you shortly.",
  "We've identified the issue and are working on a fix. Expected resolution within 24 hours.",
  "This has been resolved. Please let us know if you experience any further issues.",
  "Could you please provide more details about the issue? Screenshots would be helpful.",
  "This appears to be a configuration issue. Please check your settings under Admin > Configuration.",
];

interface SupportTicketReplyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: SupportTicket | null;
  replyMessage: string;
  onReplyMessageChange: (message: string) => void;
  onSendReply: () => void;
  isSending: boolean;
}

export function SupportTicketReplyDialog({
  open,
  onOpenChange,
  ticket,
  replyMessage,
  onReplyMessageChange,
  onSendReply,
  isSending,
}: SupportTicketReplyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Reply to Ticket</DialogTitle>
          <DialogDescription>
            {ticket?.subject}
          </DialogDescription>
        </DialogHeader>

        {ticket && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{ticket.created_by}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>{ticket.message}</Box>
            </Box>

            {ticket.responses.map((r) => (
              <div key={r.created_at} className={`p-4 rounded-lg ${r.is_admin ? "bg-primary/10 ml-8" : "bg-muted"}`}>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5 }}>
                  {r.is_admin ? "Support Team" : ticket.created_by}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>{r.message}</Box>
              </div>
            ))}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Quick Responses</Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {QUICK_RESPONSES.map((response, i) => (
                  <Button
                    key={response}
                    variant="outline"
                    size="sm"
                    onClick={() => onReplyMessageChange(response)}
                    sx={{ fontSize: '0.75rem' }}
                  >
                    Template {i + 1}
                  </Button>
                ))}
              </Box>
            </Box>

            <Textarea
              value={replyMessage}
              onChange={(e) => onReplyMessageChange(e.target.value)}
              placeholder="Type your reply..."
              rows={4}
            />
          </Box>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSendReply}
            disabled={!replyMessage.trim() || isSending}
          >
            {isSending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <EmailIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Send Reply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
