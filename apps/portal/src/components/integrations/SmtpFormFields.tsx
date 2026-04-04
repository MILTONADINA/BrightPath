import InfoIcon from "@mui/icons-material/Info";
import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface SmtpFormData {
  provider: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  smtp_password: string;
  from_email: string;
  from_name: string;
  use_tls: boolean;
  use_ssl: boolean;
  is_enabled: boolean;
}

interface SmtpFormFieldsProps {
  formData: SmtpFormData;
  onChange: (data: SmtpFormData) => void;
}

export function SmtpFormFields({ formData, onChange }: SmtpFormFieldsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert>
        <InfoIcon sx={{ height: '1rem', width: '1rem' }} />
        <AlertDescription>
          Use a transactional email service like SendGrid, Mailgun, Amazon SES, or Gmail SMTP for best deliverability.
        </AlertDescription>
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="smtp_host">SMTP Host *</Label>
        <Input
          id="smtp_host"
          value={formData.smtp_host}
          onChange={(e) => onChange({ ...formData, smtp_host: e.target.value })}
          placeholder="smtp.gmail.com or smtp.sendgrid.net"
          required
        />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="smtp_port">SMTP Port *</Label>
          <Input
            id="smtp_port"
            type="number"
            value={formData.smtp_port}
            onChange={(e) => onChange({ ...formData, smtp_port: parseInt(e.target.value) || 587 })}
            placeholder="587"
            required
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="from_email">From Email *</Label>
          <Input
            id="from_email"
            type="email"
            value={formData.from_email}
            onChange={(e) => onChange({ ...formData, from_email: e.target.value })}
            placeholder="noreply@school.com"
            required
          />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="smtp_username">SMTP Username *</Label>
        <Input
          id="smtp_username"
          value={formData.smtp_username}
          onChange={(e) => onChange({ ...formData, smtp_username: e.target.value })}
          placeholder="your-email@example.com or API key"
          required
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="smtp_password">SMTP Password *</Label>
        <Input
          id="smtp_password"
          type="password"
          value={formData.smtp_password}
          onChange={(e) => onChange({ ...formData, smtp_password: e.target.value })}
          placeholder="Enter SMTP password or API key"
          required
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="from_name">From Name</Label>
        <Input
          id="from_name"
          value={formData.from_name}
          onChange={(e) => onChange({ ...formData, from_name: e.target.value })}
          placeholder="School Name"
        />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Switch
            id="use_tls"
            checked={formData.use_tls}
            onCheckedChange={(checked) => onChange({ ...formData, use_tls: checked, use_ssl: checked ? formData.use_ssl : false })}
          />
          <Label htmlFor="use_tls">Use TLS (Recommended)</Label>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Switch
            id="use_ssl"
            checked={formData.use_ssl}
            onCheckedChange={(checked) => onChange({ ...formData, use_ssl: checked, use_tls: checked ? false : formData.use_tls })}
          />
          <Label htmlFor="use_ssl">Use SSL</Label>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Switch
          id="is_enabled"
          checked={formData.is_enabled}
          onCheckedChange={(checked) => onChange({ ...formData, is_enabled: checked })}
        />
        <Label htmlFor="is_enabled">Enable Email Service</Label>
      </Box>
    </Box>
  );
}
