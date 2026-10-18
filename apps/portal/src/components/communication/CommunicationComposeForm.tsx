import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";
import type { CommunicationFormData } from "./hooks/useCommunicationDialog";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

interface CommunicationComposeFormProps {
  formData: CommunicationFormData;
  setFormData: React.Dispatch<React.SetStateAction<CommunicationFormData>>;
}

export function CommunicationComposeForm({ formData, setFormData }: CommunicationComposeFormProps) {
  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
      <Box component="h3" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 600 }}>Communication Details</Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(3, 1fr)' }, gap: { md: 2 } }}>
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
          <Label htmlFor="type" sx={{ fontSize: { sm: '0.875rem' } }}>Type *</Label>
          <Select
            value={formData.type}
            onValueChange={(value) => setFormData({ ...formData, type: value })}
          >
            <SelectTrigger sx={{ height: { md: 40 }, fontSize: { sm: '0.875rem' } }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent sx={{ fontSize: { sm: '0.875rem' } }}>
              <SelectItem value="sms">{"\u{1F4F1}"} SMS</SelectItem>
              <SelectItem value="email">{"\u{1F4E7}"} Email</SelectItem>
              <SelectItem value="whatsapp" disabled={!WHATSAPP_CAPABILITY.available}>
                {"\u{1F4AC}"} WhatsApp (Unavailable)
              </SelectItem>
            </SelectContent>
          </Select>
        </Box>
      </Box>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
        <Label htmlFor="subject" sx={{ fontSize: { sm: '0.875rem' } }}>Subject</Label>
        <Input
          id="subject"
          placeholder="Enter subject (optional for SMS)"
          value={formData.subject}
          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
          sx={{ height: { md: 40 }, fontSize: { sm: '0.875rem' } }}
        />
      </Box>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
        <Label htmlFor="body" sx={{ fontSize: { sm: '0.875rem' } }}>Message Content *</Label>
        <Textarea
          id="body"
          placeholder="Enter your message content..."
          value={formData.body}
          onChange={(e) => setFormData({ ...formData, body: e.target.value })}
          rows={6}
          required
          sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '140px' } }}
        />
        <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
          {formData.type === "sms" && "SMS messages should be under 160 characters"}
        </Box>
      </Box>
    </Box>
  );
}
