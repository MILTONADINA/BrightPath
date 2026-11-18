import type { Dispatch, SetStateAction } from 'react';
import Box from '@mui/material/Box';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { MpesaConfig } from '@/lib/integration-validation';
import type { MpesaSettings } from '@/lib/api/settings';

type Props = {
  formData: MpesaConfig;
  setFormData: Dispatch<SetStateAction<MpesaConfig>>;
  settings?: Pick<MpesaSettings, 'consumer_key' | 'is_configured'> | null;
};

/** Controlled credential fields; validation and saving stay in the card. */
export function MpesaCredentialFields({ formData, setFormData, settings }: Props) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="shortcode">Business Shortcode *</Label>
        <Input
          id="shortcode"
          placeholder="Enter your M-Pesa shortcode (e.g., 174379)"
          value={formData.shortcode}
          onChange={(e) => setFormData({ ...formData, shortcode: e.target.value })}
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="consumerKey">Consumer Key {settings?.is_configured ? "(saved)" : "*"}</Label>
        <Input
          id="consumerKey"
          type="password"
          placeholder={settings?.is_configured ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (leave blank to keep)" : "Enter consumer key"}
          value={formData.consumer_key}
          onChange={(e) => setFormData({ ...formData, consumer_key: e.target.value })}
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="consumerSecret">Consumer Secret {settings?.is_configured ? "(saved)" : "*"}</Label>
        <Input
          id="consumerSecret"
          type="password"
          placeholder={settings?.is_configured ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (leave blank to keep)" : "Enter consumer secret"}
          value={formData.consumer_secret}
          onChange={(e) => setFormData({ ...formData, consumer_secret: e.target.value })}
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="passkey">Passkey</Label>
        <Input
          id="passkey"
          type="password"
          placeholder="Enter passkey"
          value={formData.passkey}
          onChange={(e) => setFormData({ ...formData, passkey: e.target.value })}
        />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Switch
          id="sandbox"
          checked={formData.is_sandbox}
          onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
        />
        <Label htmlFor="sandbox">Use Sandbox (Test Mode)</Label>
      </Box>
    </Box>
  );
}
