/**
 * Email settings tab for EmailSmsConfiguration
 */

import CircularProgress from "@mui/material/CircularProgress";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";

export interface EmailSettings {
  provider: "smtp" | "sendgrid" | "mailgun" | "ses";
  smtp_host?: string;
  smtp_port?: number;
  smtp_user?: string;
  smtp_password?: string;
  smtp_secure?: boolean;
  from_email: string;
  from_name: string;
  api_key?: string;
  enabled: boolean;
}

interface EmailSettingsTabProps {
  settings: EmailSettings;
  onSettingsChange: (settings: EmailSettings) => void;
  onSave: () => void;
  isSaving: boolean;
  testEmail: string;
  onTestEmailChange: (value: string) => void;
  onTestEmail: () => void;
  testingEmail: boolean;
}

export function EmailSettingsTab({
  settings,
  onSettingsChange,
  onSave,
  isSaving,
  testEmail,
  onTestEmailChange,
  onTestEmail,
  testingEmail,
}: EmailSettingsTabProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 3 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Email Provider</CardTitle>
              <CardDescription>Configure how emails are sent</CardDescription>
            </div>
            <Switch
              checked={settings.enabled}
              onCheckedChange={(v) => onSettingsChange({ ...settings, enabled: v })}
            />
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Provider</Label>
            <Select
              value={settings.provider}
              onValueChange={(v) => onSettingsChange({ ...settings, provider: v as EmailSettings["provider"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="smtp">SMTP Server</SelectItem>
                <SelectItem value="sendgrid">SendGrid</SelectItem>
                <SelectItem value="mailgun">Mailgun</SelectItem>
                <SelectItem value="ses">Amazon SES</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {settings.provider === "smtp" ? (
            <>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>SMTP Host</Label>
                  <Input
                    value={settings.smtp_host || ""}
                    onChange={(e) => onSettingsChange({ ...settings, smtp_host: e.target.value })}
                    placeholder="smtp.example.com"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Port</Label>
                  <Input
                    type="number"
                    value={settings.smtp_port || 587}
                    onChange={(e) => onSettingsChange({ ...settings, smtp_port: parseInt(e.target.value) })}
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Username</Label>
                <Input
                  value={settings.smtp_user || ""}
                  onChange={(e) => onSettingsChange({ ...settings, smtp_user: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Password</Label>
                <Input
                  type="password"
                  value={settings.smtp_password || ""}
                  onChange={(e) => onSettingsChange({ ...settings, smtp_password: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  checked={settings.smtp_secure}
                  onCheckedChange={(v) => onSettingsChange({ ...settings, smtp_secure: v })}
                />
                <Label>Use TLS/SSL</Label>
              </Box>
            </>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>API Key</Label>
              <Input
                type="password"
                value={settings.api_key || ""}
                onChange={(e) => onSettingsChange({ ...settings, api_key: e.target.value })}
                placeholder="Enter API key"
              />
            </Box>
          )}

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>From Email</Label>
              <Input
                value={settings.from_email}
                onChange={(e) => onSettingsChange({ ...settings, from_email: e.target.value })}
                placeholder="noreply@example.com"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>From Name</Label>
              <Input
                value={settings.from_name}
                onChange={(e) => onSettingsChange({ ...settings, from_name: e.target.value })}
              />
            </Box>
          </Box>

          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Save Email Settings
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Test Email</CardTitle>
          <CardDescription>Send a test email to verify configuration</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Test Email Address</Label>
            <Input
              value={testEmail}
              onChange={(e) => onTestEmailChange(e.target.value)}
              placeholder="test@example.com"
            />
          </Box>
          <Button onClick={onTestEmail} disabled={testingEmail || !settings.enabled}>
            {testingEmail ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Send Test Email
          </Button>

          <Alert>
            <AlertDescription>
              {settings.enabled ? (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'success.main' }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16 }} /> Email is enabled
                </Box>
              ) : (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.dark' }}>
                  <ErrorIcon sx={{ height: 16, width: 16 }} /> Email is disabled
                </Box>
              )}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </Box>
  );
}
