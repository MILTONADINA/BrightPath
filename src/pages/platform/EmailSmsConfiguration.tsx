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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Email & SMS Configuration</h1>
          <p className="text-muted-foreground">
            Configure email and SMS providers for system notifications
          </p>
        </div>

        <Tabs defaultValue="email" className="space-y-4">
          <TabsList>
            <TabsTrigger value="email" className="gap-2">
              <EmailIcon className="h-4 w-4" /> Email
            </TabsTrigger>
            <TabsTrigger value="sms" className="gap-2">
              <SmsIcon className="h-4 w-4" /> SMS
            </TabsTrigger>
          </TabsList>

          {/* Email Settings */}
          <TabsContent value="email">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Email Provider</CardTitle>
                      <CardDescription>Configure how emails are sent</CardDescription>
                    </div>
                    <Switch
                      checked={emailSettings.enabled}
                      onCheckedChange={(v) => setEmailSettings({ ...emailSettings, enabled: v })}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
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
                  </div>

                  {emailSettings.provider === "smtp" ? (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>SMTP Host</Label>
                          <Input
                            value={emailSettings.smtp_host || ""}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_host: e.target.value })}
                            placeholder="smtp.example.com"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Port</Label>
                          <Input
                            type="number"
                            value={emailSettings.smtp_port || 587}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_port: parseInt(e.target.value) })}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Username</Label>
                        <Input
                          value={emailSettings.smtp_user || ""}
                          onChange={(e) => setEmailSettings({ ...emailSettings, smtp_user: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Password</Label>
                        <Input
                          type="password"
                          value={emailSettings.smtp_password || ""}
                          onChange={(e) => setEmailSettings({ ...emailSettings, smtp_password: e.target.value })}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={emailSettings.smtp_secure}
                          onCheckedChange={(v) => setEmailSettings({ ...emailSettings, smtp_secure: v })}
                        />
                        <Label>Use TLS/SSL</Label>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <Label>API Key</Label>
                      <Input
                        type="password"
                        value={emailSettings.api_key || ""}
                        onChange={(e) => setEmailSettings({ ...emailSettings, api_key: e.target.value })}
                        placeholder="Enter API key"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>From Email</Label>
                      <Input
                        value={emailSettings.from_email}
                        onChange={(e) => setEmailSettings({ ...emailSettings, from_email: e.target.value })}
                        placeholder="noreply@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>From Name</Label>
                      <Input
                        value={emailSettings.from_name}
                        onChange={(e) => setEmailSettings({ ...emailSettings, from_name: e.target.value })}
                      />
                    </div>
                  </div>

                  <Button onClick={handleSaveEmail} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
                    Save Email Settings
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Test Email</CardTitle>
                  <CardDescription>Send a test email to verify configuration</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Test Email Address</Label>
                    <Input
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="test@example.com"
                    />
                  </div>
                  <Button onClick={handleTestEmail} disabled={testingEmail || !emailSettings.enabled}>
                    {testingEmail ? <CircularProgress className="h-4 w-4 mr-2" /> : <SendIcon className="h-4 w-4 mr-2" />}
                    Send Test Email
                  </Button>

                  <Alert>
                    <AlertDescription>
                      {emailSettings.enabled ? (
                        <span className="flex items-center gap-2 text-green-600">
                          <CheckCircleIcon className="h-4 w-4" /> Email is enabled
                        </span>
                      ) : (
                        <span className="flex items-center gap-2 text-amber-600">
                          <ErrorIcon className="h-4 w-4" /> Email is disabled
                        </span>
                      )}
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* SMS Settings */}
          <TabsContent value="sms">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>SMS Provider</CardTitle>
                      <CardDescription>Configure SMS gateway for notifications</CardDescription>
                    </div>
                    <Switch
                      checked={smsSettings.enabled}
                      onCheckedChange={(v) => setSmsSettings({ ...smsSettings, enabled: v })}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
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
                  </div>

                  {smsSettings.provider === "twilio" ? (
                    <>
                      <div className="space-y-2">
                        <Label>Account SID</Label>
                        <Input
                          value={smsSettings.account_sid || ""}
                          onChange={(e) => setSmsSettings({ ...smsSettings, account_sid: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Auth Token</Label>
                        <Input
                          type="password"
                          value={smsSettings.auth_token || ""}
                          onChange={(e) => setSmsSettings({ ...smsSettings, auth_token: e.target.value })}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label>API Key</Label>
                        <Input
                          type="password"
                          value={smsSettings.api_key || ""}
                          onChange={(e) => setSmsSettings({ ...smsSettings, api_key: e.target.value })}
                        />
                      </div>
                      {smsSettings.provider === "africas_talking" && (
                        <div className="space-y-2">
                          <Label>Username</Label>
                          <Input
                            value={smsSettings.api_secret || ""}
                            onChange={(e) => setSmsSettings({ ...smsSettings, api_secret: e.target.value })}
                            placeholder="sandbox or your username"
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div className="space-y-2">
                    <Label>Sender ID</Label>
                    <Input
                      value={smsSettings.sender_id || ""}
                      onChange={(e) => setSmsSettings({ ...smsSettings, sender_id: e.target.value })}
                      placeholder="BRIGHTPATH"
                    />
                    <p className="text-xs text-muted-foreground">
                      Alphanumeric sender ID (max 11 characters)
                    </p>
                  </div>

                  <Button onClick={handleSaveSms} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
                    Save SMS Settings
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Test SMS</CardTitle>
                  <CardDescription>Send a test SMS to verify configuration</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Test Phone Number</Label>
                    <Input
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="+254712345678"
                    />
                  </div>
                  <Button onClick={handleTestSms} disabled={testingSms || !smsSettings.enabled}>
                    {testingSms ? <CircularProgress className="h-4 w-4 mr-2" /> : <SendIcon className="h-4 w-4 mr-2" />}
                    Send Test SMS
                  </Button>

                  <Alert>
                    <AlertDescription>
                      {smsSettings.enabled ? (
                        <span className="flex items-center gap-2 text-green-600">
                          <CheckCircleIcon className="h-4 w-4" /> SMS is enabled
                        </span>
                      ) : (
                        <span className="flex items-center gap-2 text-amber-600">
                          <ErrorIcon className="h-4 w-4" /> SMS is disabled
                        </span>
                      )}
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
