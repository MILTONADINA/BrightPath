import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import type { CommunicationWithDetails } from "@/hooks/useCommunication";
import type { CommunicationFormData } from "./hooks/useCommunicationDialog";
import { getCommunicationIcon } from "./hooks/useCommunicationDialog";

// ── View-only detail display ──────────────────────────────────────────

interface CommunicationViewOnlyProps {
  communication?: CommunicationWithDetails;
}

export function CommunicationViewOnly({ communication }: CommunicationViewOnlyProps) {
  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 }, py: { sm: 2 } }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { md: 2 } }}>
        <div>
          <Label sx={{ fontSize: { sm: '0.875rem' } }}>Type</Label>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, mt: { sm: 0.5 } }}>
            <Box component="span" sx={{ fontSize: { md: '1.125rem' } }}>{getCommunicationIcon(communication?.type || "")}</Box>
            <Box component="span" sx={{ fontWeight: 500, fontSize: { sm: '0.875rem' } }}>{communication?.type?.toUpperCase()}</Box>
          </Box>
        </div>
        <div>
          <Label sx={{ fontSize: { sm: '0.875rem' } }}>Status</Label>
          <Box sx={{ mt: { sm: 0.5 } }}>
            <Box component="span" sx={{
              px: { xs: 1.5, sm: 1 }, py: { xs: 1, sm: 0.5 }, borderRadius: 1, fontSize: { xs: '1rem', sm: '0.875rem' },
              bgcolor: communication?.status === "sent" ? 'success.light' : communication?.status === "sending" ? 'warning.light' : communication?.status === "failed" ? 'error.light' : 'grey.100',
              color: communication?.status === "sent" ? 'success.dark' : communication?.status === "sending" ? 'warning.dark' : communication?.status === "failed" ? 'error.dark' : 'text.secondary',
            }}>
              {communication?.status}
            </Box>
          </Box>
        </div>
      </Box>
      <div>
        <Label sx={{ fontSize: { sm: '0.875rem' } }}>Subject</Label>
        <Box sx={{ mt: { sm: 0.5 }, p: { md: 1 }, bgcolor: 'grey.50', borderRadius: 1, fontSize: { sm: '0.875rem' } }}>{communication?.subject}</Box>
      </div>
      <div>
        <Label sx={{ fontSize: { sm: '0.875rem' } }}>Content</Label>
        <Box sx={{ mt: { sm: 0.5 }, p: { md: 1 }, bgcolor: 'grey.50', borderRadius: 1, whiteSpace: 'pre-wrap', fontSize: { sm: '0.875rem' } }}>{communication?.body}</Box>
      </div>
    </Box>
  );
}

// ── Review & confirm (step 3) ─────────────────────────────────────────

interface CommunicationReviewProps {
  formData: CommunicationFormData;
  setStep: (step: number) => void;
  getTotalRecipients: () => number;
  getRecipientDetails: () => { name: string | null | undefined; type: string }[];
}

export function CommunicationReview({
  formData,
  setStep,
  getTotalRecipients,
  getRecipientDetails,
}: CommunicationReviewProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Review &amp; Confirm</Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
          Please review your communication before sending
        </Box>
      </div>

      {/* Communication Details */}
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="h4" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Communication Details</Box>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStep(1)}
          >
            Edit
          </Button>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Type:</Box>
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {getCommunicationIcon(formData.type)} {formData.type.toUpperCase()}
            </Box>
          </Box>
          {formData.subject && (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Subject:</Box>
              <Box component="span" sx={{ flex: 1 }}>{formData.subject}</Box>
            </Box>
          )}
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Message:</Box>
            <Box sx={{ flex: 1, p: 1.5, borderRadius: 1, fontSize: '0.875rem', whiteSpace: 'pre-wrap', bgcolor: 'action.selected' }}>
              {formData.body}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
            {formData.type === "sms" && `${formData.body.length} characters`}
          </Box>
        </Box>
      </Box>

      {/* Recipients Summary */}
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="h4" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Recipients</Box>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStep(2)}
          >
            Edit
          </Button>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Badge variant="secondary" sx={{ fontSize: '1rem', fontWeight: 600 }}>
            {getTotalRecipients()} Total Recipients
          </Badge>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, fontSize: '0.875rem' }}>
          {formData.recipients.students.length > 0 && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              <span>{formData.recipients.students.length} Students</span>
            </Box>
          )}
          {formData.recipients.parents.length > 0 && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <MailIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              <span>{formData.recipients.parents.length} Parents</span>
            </Box>
          )}
          {formData.recipients.staff.length > 0 && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ChatIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              <span>{formData.recipients.staff.length} Staff</span>
            </Box>
          )}
        </Box>

        {/* Recipient List Preview */}
        <ScrollArea sx={{ maxHeight: 128, border: 1, borderColor: 'divider', borderRadius: 1, p: 1, mt: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {getRecipientDetails().slice(0, 10).map((recipient, idx) => (
              <Box key={idx} sx={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                  {recipient.type}
                </Badge>
                <span>{recipient.name}</span>
              </Box>
            ))}
            {getRecipientDetails().length > 10 && (
              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', fontStyle: 'italic' }}>
                + {getRecipientDetails().length - 10} more recipients
              </Box>
            )}
          </Box>
        </ScrollArea>
      </Box>

      {getTotalRecipients() === 0 && (
        <Box sx={{ p: 2, border: 1, borderColor: 'warning.light', borderRadius: 2, fontSize: '0.875rem', bgcolor: 'warning.light', color: 'warning.contrastText' }}>
          No recipients selected. Please go back and select at least one recipient.
        </Box>
      )}
    </Box>
  );
}
