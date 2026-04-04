/**
 * Record Payment - Receipt Options (generate, email, SMS)
 */

import DescriptionIcon from "@mui/icons-material/Description";
import MailIcon from "@mui/icons-material/Mail";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";

interface ReceiptOptionsProps {
  generateReceipt: boolean;
  onGenerateReceiptChange: (checked: boolean) => void;
  sendEmailReceipt: boolean;
  onSendEmailReceiptChange: (checked: boolean) => void;
  sendSMSReceipt: boolean;
  onSendSMSReceiptChange: (checked: boolean) => void;
  hasPhoneNumber: boolean;
}

export function ReceiptOptions({
  generateReceipt,
  onGenerateReceiptChange,
  sendEmailReceipt,
  onSendEmailReceiptChange,
  sendSMSReceipt,
  onSendSMSReceiptChange,
  hasPhoneNumber,
}: ReceiptOptionsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
        <Checkbox
          id="generate_receipt"
          checked={generateReceipt}
          onCheckedChange={(checked) => onGenerateReceiptChange(checked === true)}
        />
        <Label
          htmlFor="generate_receipt"
          sx={{ fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}
        >
          <DescriptionIcon sx={{ height: 16, width: 16 }} />
          Generate Receipt
        </Label>
      </Box>

      {generateReceipt && (
        <Box sx={{ ml: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
            <Checkbox
              id="send_email_receipt"
              checked={sendEmailReceipt}
              onCheckedChange={(checked) => onSendEmailReceiptChange(checked === true)}
            />
            <Label
              htmlFor="send_email_receipt"
              sx={{ fontSize: '0.875rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}
            >
              <MailIcon sx={{ height: 16, width: 16 }} />
              Send Email Receipt
            </Label>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
            <Checkbox
              id="send_sms_receipt"
              checked={sendSMSReceipt}
              onCheckedChange={(checked) => onSendSMSReceiptChange(checked === true)}
              disabled={!hasPhoneNumber}
            />
            <Label
              htmlFor="send_sms_receipt"
              sx={{ fontSize: '0.875rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}
            >
              <SmartphoneIcon sx={{ height: 16, width: 16 }} />
              Send SMS Receipt
              {!hasPhoneNumber && (
                <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', ml: 1 }}>
                  (Enter phone number above)
                </Box>
              )}
            </Label>
          </Box>
        </Box>
      )}
    </Box>
  );
}
