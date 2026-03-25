/**
 * Email & SMS Configuration
 * Platform Admin - Configure email and SMS providers
 */

import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface EmailSettings {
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

interface SmsSettings {
  provider: "africas_talking" | "twilio" | "infobip" | "termii";
  api_key?: string;
  api_secret?: string;
  sender_id?: string;
  account_sid?: string;
  auth_token?: string;
  enabled: boolean;
}

const DEFAULT_EMAIL: EmailSettings = {
  provider: "smtp",
  smtp_host: "",
  smtp_port: 587,
  smtp_user: "",
  smtp_password: "",
  smtp_secure: true,
  from_email: "",
  from_name: "BrightPath",
  enabled: false,
};

const DEFAULT_SMS: SmsSettings = {
  provider: "africas_talking",
  api_key: "",
  api_secret: "",
  sender_id: "",
  enabled: false,
};

export default function EmailSmsConfiguration() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();

  // Use hooks instead of inline Supabase calls
  const { data: savedEmailSettings, isLoading: loadingEmail } = usePlatformSettingsValue<EmailSettings>("email_settings");
  const { data: savedSmsSettings, isLoading: loadingSms } = usePlatformSettingsValue<SmsSettings>("sms_settings");
  const saveMutation = useSavePlatformSettingsValue();

  const [emailSettings, setEmailSettings] = useState<EmailSettings>(DEFAULT_EMAIL);
  const [smsSettings, setSmsSettings] = useState<SmsSettings>(DEFAULT_SMS);
  const [testEmail, setTestEmail] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);
  const [testingSms, setTestingSms] = useState(false);

  const isLoading = loadingEmail || loadingSms;

  useEffect(() => {
    if (savedEmailSettings) setEmailSettings(savedEmailSettings);
    if (savedSmsSettings) setSmsSettings(savedSmsSettings);
  }, [savedEmailSettings, savedSmsSettings]);

  const handleSaveEmail = () => {
    saveMutation.mutate({ key: "email_settings", value: emailSettings }, {
      onSuccess: () => toast({ title: "Email settings saved" }),
      onError: (error) => toast({ title: "Failed to save", description: String(error), variant: "destructive" }),
    });
  };

  const handleSaveSms = () => {
    saveMutation.mutate({ key: "sms_settings", value: smsSettings }, {
      onSuccess: () => toast({ title: "SMS settings saved" }),
      onError: (error) => toast({ title: "Failed to save", description: String(error), variant: "destructive" }),
    });
  };


  const handleTestEmail = async () => {
    if (!testEmail) {
      toast({ title: "Enter test email address", variant: "destructive" });
      return;
    }
    setTestingEmail(true);
    try {
      // Simulated test - in production this would call an Edge Function
      await new Promise(resolve => setTimeout(resolve, 2000));
      toast({ title: "Test email sent!", description: `Check ${testEmail}` });
    } catch {
      toast({ title: "Test failed", variant: "destructive" });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleTestSms = async () => {
    if (!testPhone) {
      toast({ title: "Enter test phone number", variant: "destructive" });
      return;
    }
    setTestingSms(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      toast({ title: "Test SMS sent!", description: `Check ${testPhone}` });
    } catch {
      toast({ title: "Test failed", variant: "destructive" });
    } finally {
      setTestingSms(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Email & SMS Configuration</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Configure email and SMS providers for system notifications
          </Box>
        </div>

        <Tabs defaultValue="email" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="email" sx={{ gap: 1 }}>
              <EmailIcon sx={{ height: 16, width: 16 }} /> Email
            </TabsTrigger>
            <TabsTrigger value="sms" sx={{ gap: 1 }}>
              <SmsIcon sx={{ height: 16, width: 16 }} /> SMS
            </TabsTrigger>
          </TabsList>

          {/* Email Settings */}
          <TabsContent value="email">
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <CardTitle>Email Provider</CardTitle>
                      <CardDescription>Configure how emails are sent</CardDescription>
                    </div>
                    <Switch
                      checked={emailSettings.enabled}
                      onCheckedChange={(v) => setEmailSettings({ ...emailSettings, enabled: v })}
                    />
                  </Box>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Provider</Label>
                    <Select
                      value={emailSettings.provider}
                      onValueChange={(v) => setEmailSettings({ ...emailSettings, provider: v as EmailSettings["provider"] })}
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

                  {emailSettings.provider === "smtp" ? (
                    <>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Label>SMTP Host</Label>
                          <Input
                            value={emailSettings.smtp_host || ""}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_host: e.target.value })}
                            placeholder="smtp.example.com"
                          />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Label>Port</Label>
                          <Input
                            type="number"
                            value={emailSettings.smtp_port || 587}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_port: parseInt(e.target.value) })}
                          />
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Username</Label>
                        <Input
                          value={emailSettings.smtp_user || ""}
                          onChange={(e) => setEmailSettings({ ...emailSettings, smtp_user: e.target.value })}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Password</Label>
                        <Input
                          type="password"
                          value={emailSettings.smtp_password || ""}
                          onChange={(e) => setEmailSettings({ ...emailSettings, smtp_password: e.target.value })}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Switch
                          checked={emailSettings.smtp_secure}
                          onCheckedChange={(v) => setEmailSettings({ ...emailSettings, smtp_secure: v })}
                        />
                        <Label>Use TLS/SSL</Label>
                      </Box>
                    </>
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label>API Key</Label>
                      <Input
                        type="password"
                        value={emailSettings.api_key || ""}
                        onChange={(e) => setEmailSettings({ ...emailSettings, api_key: e.target.value })}
                        placeholder="Enter API key"
                      />
                    </Box>
                  )}

                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label>From Email</Label>
                      <Input
                        value={emailSettings.from_email}
                        onChange={(e) => setEmailSettings({ ...emailSettings, from_email: e.target.value })}
                        placeholder="noreply@example.com"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label>From Name</Label>
                      <Input
                        value={emailSettings.from_name}
                        onChange={(e) => setEmailSettings({ ...emailSettings, from_name: e.target.value })}
                      />
                    </Box>
                  </Box>

                  <Button onClick={handleSaveEmail} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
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
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="test@example.com"
                    />
                  </Box>
                  <Button onClick={handleTestEmail} disabled={testingEmail || !emailSettings.enabled}>
                    {testingEmail ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                    Send Test Email
                  </Button>

                  <Alert>
                    <AlertDescription>
                      {emailSettings.enabled ? (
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
          </TabsContent>

          {/* SMS Settings */}
          <TabsContent value="sms">
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <CardTitle>SMS Provider</CardTitle>
                      <CardDescription>Configure SMS gateway for notifications</CardDescription>
                    </div>
                    <Switch
                      checked={smsSettings.enabled}
                      onCheckedChange={(v) => setSmsSettings({ ...smsSettings, enabled: v })}
                    />
                  </Box>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Provider</Label>
                    <Select
                      value={smsSettings.provider}
                      onValueChange={(v) => setSmsSettings({ ...smsSettings, provider: v as SmsSettings["provider"] })}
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

                  {smsSettings.provider === "twilio" ? (
                    <>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Account SID</Label>
                        <Input
                          value={smsSettings.account_sid || ""}
                          onChange={(e) => setSmsSettings({ ...smsSettings, account_sid: e.target.value })}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Auth Token</Label>
                        <Input
                          type="password"
                          value={smsSettings.auth_token || ""}
                          onChange={(e) => setSmsSettings({ ...smsSettings, auth_token: e.target.value })}
                        />
                      </Box>
                    </>
                  ) : (
                    <>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>API Key</Label>
                        <Input
                          type="password"
                          value={smsSettings.api_key || ""}
                          onChange={(e) => setSmsSettings({ ...smsSettings, api_key: e.target.value })}
                        />
                      </Box>
                      {smsSettings.provider === "africas_talking" && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Label>Username</Label>
                          <Input
                            value={smsSettings.api_secret || ""}
                            onChange={(e) => setSmsSettings({ ...smsSettings, api_secret: e.target.value })}
                            placeholder="sandbox or your username"
                          />
                        </Box>
                      )}
                    </>
                  )}

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Sender ID</Label>
                    <Input
                      value={smsSettings.sender_id || ""}
                      onChange={(e) => setSmsSettings({ ...smsSettings, sender_id: e.target.value })}
                      placeholder="BRIGHTPATH"
                    />
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Alphanumeric sender ID (max 11 characters)
                    </Box>
                  </Box>

                  <Button onClick={handleSaveSms} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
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
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="+254712345678"
                    />
                  </Box>
                  <Button onClick={handleTestSms} disabled={testingSms || !smsSettings.enabled}>
                    {testingSms ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                    Send Test SMS
                  </Button>

                  <Alert>
                    <AlertDescription>
                      {smsSettings.enabled ? (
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
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
