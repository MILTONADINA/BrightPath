/**
 * Invoice Notification Options
 * Checkboxes for configuring invoice notification delivery (email, SMS)
 */

import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

interface InvoiceNotificationOptionsProps {
  sendNotification: boolean;
  onSendNotificationChange: (v: boolean) => void;
  sendEmail: boolean;
  onSendEmailChange: (v: boolean) => void;
  sendSMS: boolean;
  onSendSMSChange: (v: boolean) => void;
}

export function InvoiceNotificationOptions({
  sendNotification,
  onSendNotificationChange,
  sendEmail,
  onSendEmailChange,
  sendSMS,
  onSendSMSChange,
}: InvoiceNotificationOptionsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, borderTop: 1, borderColor: 'divider', pt: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box component="input"
          type="checkbox"
          id="send_notification"
          checked={sendNotification}
          onChange={(e) => onSendNotificationChange(e.target.checked)}
          sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
          aria-label="Send Notification to Parent/Guardian"
        />
        <Label htmlFor="send_notification" sx={{ fontWeight: 500, cursor: 'pointer' }}>
          Send Notification to Parent/Guardian
        </Label>
      </Box>
      {sendNotification && (
        <Box sx={{ ml: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="input"
              type="checkbox"
              id="send_email"
              checked={sendEmail}
              onChange={(e) => onSendEmailChange(e.target.checked)}
              sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
              aria-label="Send Email"
            />
            <Label htmlFor="send_email" sx={{ fontSize: '0.875rem', cursor: 'pointer' }}>
              Send Email
            </Label>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="input"
              type="checkbox"
              id="send_sms"
              checked={sendSMS}
              onChange={(e) => onSendSMSChange(e.target.checked)}
              sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
              aria-label="Send SMS"
            />
            <Label htmlFor="send_sms" sx={{ fontSize: '0.875rem', cursor: 'pointer' }}>
              Send SMS
            </Label>
          </Box>
        </Box>
      )}
    </Box>
  );
}
