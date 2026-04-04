/**
 * SAML 2.0 tab content for SSOConfigDialog
 */
import InfoIcon from "@mui/icons-material/Info";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

interface SAMLFormData {
  entity_id: string;
  sso_url: string;
  certificate: string;
  attribute_mapping: string;
  is_enabled: boolean;
}

interface SAMLTabContentProps {
  formData: SAMLFormData;
  onChange: (data: SAMLFormData) => void;
}

export function SAMLTabContent({ formData, onChange }: SAMLTabContentProps) {
  return (
    <>
      <Alert>
        <InfoIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          <Box component="p" sx={{ mb: 1 }}>
            Configure SAML 2.0 authentication. You'll need your Identity Provider's metadata or configuration
            details.
          </Box>
          <Box
            component="a"
            href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
            target="_blank"
            rel="noopener noreferrer"
            sx={{ color: 'primary.main', fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center', gap: 0.5, '&:hover': { textDecoration: 'underline' } }}
          >
            View SAML Documentation <OpenInNewIcon sx={{ height: 12, width: 12 }} />
          </Box>
        </AlertDescription>
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="saml-entity-id">Entity ID *</Label>
        <Input
          id="saml-entity-id"
          value={formData.entity_id}
          onChange={(e) => onChange({ ...formData, entity_id: e.target.value })}
          placeholder="https://your-idp.com/entity"
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Your Identity Provider's Entity ID</Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="saml-sso-url">SSO URL *</Label>
        <Input
          id="saml-sso-url"
          value={formData.sso_url}
          onChange={(e) => onChange({ ...formData, sso_url: e.target.value })}
          placeholder="https://your-idp.com/sso"
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Single Sign-On URL from your Identity Provider</Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="saml-certificate">X.509 Certificate *</Label>
        <Textarea
          id="saml-certificate"
          value={formData.certificate}
          onChange={(e) => onChange({ ...formData, certificate: e.target.value })}
          placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
          rows={6}
          required
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Public certificate from your Identity Provider</Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="saml-attribute-mapping">Attribute Mapping (JSON)</Label>
        <Textarea
          id="saml-attribute-mapping"
          value={formData.attribute_mapping}
          onChange={(e) => onChange({ ...formData, attribute_mapping: e.target.value })}
          rows={8}
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Map SAML attributes to user profile fields (JSON format)
        </Box>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          <Label>Enable SAML SSO</Label>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable SAML-based single sign-on</Box>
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
            SAML SSO is enabled. Users will see SAML login option on the login page.
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
