import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SMSFormData {
  provider: string;
  api_key: string;
  username: string;
  sender_id: string;
  account_sid: string;
  auth_token: string;
  is_enabled: boolean;
  is_sandbox: boolean;
}

interface SMSProviderFieldsProps {
  formData: SMSFormData;
  setFormData: (data: SMSFormData) => void;
}

export function AfricasTalkingFields({ formData, setFormData }: SMSProviderFieldsProps) {
  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="username">Username *</Label>
        <Input
          id="username"
          value={formData.username}
          onChange={(e) => setFormData({ ...formData, username: e.target.value })}
          placeholder="Enter your Africa's Talking username"
          required
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="api_key">API Key *</Label>
        <Input
          id="api_key"
          type="password"
          value={formData.api_key}
          onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
          placeholder="Enter your API key"
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Get your API key from your Africa&apos;s Talking dashboard
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="sender_id">Sender ID (Optional)</Label>
        <Input
          id="sender_id"
          value={formData.sender_id}
          onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
          placeholder="e.g., SCHOOL"
          maxLength={11}
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Short code or alphanumeric sender ID (max 11 characters)
        </Box>
      </Box>
    </>
  );
}

export function TwilioFields({ formData, setFormData }: SMSProviderFieldsProps) {
  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="account_sid">Account SID *</Label>
        <Input
          id="account_sid"
          value={formData.account_sid}
          onChange={(e) => setFormData({ ...formData, account_sid: e.target.value })}
          placeholder="Enter your Twilio Account SID"
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Get your Account SID from your Twilio Console
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="auth_token">Auth Token *</Label>
        <Input
          id="auth_token"
          type="password"
          value={formData.auth_token}
          onChange={(e) => setFormData({ ...formData, auth_token: e.target.value })}
          placeholder="Enter your Twilio Auth Token"
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Get your Auth Token from your Twilio Console
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="sender_id">Phone Number (From) *</Label>
        <Input
          id="sender_id"
          value={formData.sender_id}
          onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
          placeholder="+1234567890"
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Your Twilio phone number in E.164 format (e.g., +1234567890)
        </Box>
      </Box>
    </>
  );
}
