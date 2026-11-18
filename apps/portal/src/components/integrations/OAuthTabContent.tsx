/**
 * OAuth 2.0 tab content for SSOConfigDialog
 */
import InfoIcon from "@mui/icons-material/Info";
import ErrorIcon from "@mui/icons-material/Error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

interface OAuthFormData {
  provider: string;
  client_id: string;
  client_secret: string;
  redirect_uri: string;
  is_enabled: boolean;
}

interface OAuthTabContentProps {
  formData: OAuthFormData;
  onChange: (data: OAuthFormData) => void;
  callbackUrl: string;
}

export function OAuthTabContent({ formData, onChange, callbackUrl }: OAuthTabContentProps) {
  return (
    <>
      <Alert>
        <InfoIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          <Box component="p" sx={{ mb: 1 }}>
            For Google and Microsoft, Supabase handles OAuth automatically. Configure in Supabase Dashboard
            under Authentication &rarr; Providers.
          </Box>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>
            Callback URL: <Box component="code" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', px: 0.5, py: 0.25, borderRadius: 1 }}>{callbackUrl}</Box>
          </Box>
        </AlertDescription>
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="oauth-provider">OAuth Provider</Label>
        <Select
          value={formData.provider}
          onValueChange={(value) => onChange({ ...formData, provider: value })}
        >
          <SelectTrigger id="oauth-provider">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="google">Google (via Supabase)</SelectItem>
            <SelectItem value="microsoft">Microsoft (via Supabase)</SelectItem>
            <SelectItem value="custom">Custom OAuth Provider</SelectItem>
          </SelectContent>
        </Select>
      </Box>

      {formData.provider === "custom" && (
        <>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="oauth-client-id">Client ID *</Label>
            <Input
              id="oauth-client-id"
              value={formData.client_id}
              onChange={(e) => onChange({ ...formData, client_id: e.target.value })}
              placeholder="Enter OAuth Client ID"
              required
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="oauth-client-secret">Client Secret *</Label>
            <Input
              id="oauth-client-secret"
              type="password"
              value={formData.client_secret}
              onChange={(e) => onChange({ ...formData, client_secret: e.target.value })}
              placeholder="Enter OAuth Client Secret"
              required
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="oauth-redirect-uri">Redirect URI</Label>
            <Input
              id="oauth-redirect-uri"
              value={formData.redirect_uri}
              onChange={(e) => onChange({ ...formData, redirect_uri: e.target.value })}
              placeholder={callbackUrl}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Leave empty to use default callback URL</Box>
          </Box>
        </>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          <Label>Enable OAuth SSO</Label>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable OAuth-based single sign-on</Box>
        </Box>
        <Switch
          checked={formData.is_enabled}
          onCheckedChange={(checked) => onChange({ ...formData, is_enabled: checked })}
        />
      </Box>

      {formData.is_enabled && (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            OAuth SSO is enabled. Users will see OAuth login options on the login page.
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
