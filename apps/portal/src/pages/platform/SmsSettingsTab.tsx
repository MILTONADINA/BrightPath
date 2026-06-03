/**
 * SMS settings tab for EmailSmsConfiguration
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

export interface SmsSettings {
  provider: "africas_talking" | "twilio" | "infobip" | "termii";
  api_key?: string;
  api_secret?: string;
  sender_id?: string;
  account_sid?: string;
  auth_token?: string;
  enabled: boolean;
}

interface SmsSettingsTabProps {
  settings: SmsSettings;
  onSettingsChange: (settings: SmsSettings) => void;
  onSave: () => void;
  isSaving: boolean;
  testPhone: string;
  onTestPhoneChange: (value: string) => void;
  onTestSms: () => void;
  testingSms: boolean;
}

export function SmsSettingsTab({
  settings,
  onSettingsChange,
  onSave,
  isSaving,
  testPhone,
  onTestPhoneChange,
  onTestSms,
  testingSms,
}: SmsSettingsTabProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 3 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>SMS Provider</CardTitle>
              <CardDescription>Configure SMS gateway for notifications</CardDescription>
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
              onValueChange={(v) => onSettingsChange({ ...settings, provider: v as SmsSettings["provider"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="africas_talking">Africa's Talking</SelectItem>
                <SelectItem value="twilio">Twilio</SelectItem>
                <SelectItem value="infobip">Infobip</SelectItem>
                <SelectItem value="termii">Termii</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {settings.provider === "twilio" ? (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Account SID</Label>
                <Input
                  value={settings.account_sid || ""}
                  onChange={(e) => onSettingsChange({ ...settings, account_sid: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Auth Token</Label>
                <Input
                  type="password"
                  value={settings.auth_token || ""}
                  onChange={(e) => onSettingsChange({ ...settings, auth_token: e.target.value })}
                />
              </Box>
            </>
          ) : (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>API Key</Label>
                <Input
                  type="password"
                  value={settings.api_key || ""}
                  onChange={(e) => onSettingsChange({ ...settings, api_key: e.target.value })}
                />
              </Box>
              {settings.provider === "africas_talking" && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Username</Label>
                  <Input
                    value={settings.api_secret || ""}
                    onChange={(e) => onSettingsChange({ ...settings, api_secret: e.target.value })}
                    placeholder="sandbox or your username"
                  />
                </Box>
              )}
            </>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Sender ID</Label>
            <Input
              value={settings.sender_id || ""}
              onChange={(e) => onSettingsChange({ ...settings, sender_id: e.target.value })}
              placeholder="BRIGHTPATH"
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Alphanumeric sender ID (max 11 characters)
            </Box>
          </Box>

          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Save SMS Settings
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Test SMS</CardTitle>
          <CardDescription>Send a test SMS to verify configuration</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Test Phone Number</Label>
            <Input
              value={testPhone}
              onChange={(e) => onTestPhoneChange(e.target.value)}
              placeholder="+254712345678"
            />
          </Box>
          <Button onClick={onTestSms} disabled={testingSms || !settings.enabled}>
            {testingSms ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Send Test SMS
          </Button>

          <Alert>
            <AlertDescription>
              {settings.enabled ? (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'success.main' }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16 }} /> SMS is enabled
                </Box>
              ) : (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.dark' }}>
                  <ErrorIcon sx={{ height: 16, width: 16 }} /> SMS is disabled
                </Box>
              )}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </Box>
  );
}
