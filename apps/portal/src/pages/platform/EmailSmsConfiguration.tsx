/**
 * Email & SMS Configuration
 * Platform Admin - Configure email and SMS providers
 */

import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import Box from "@mui/material/Box";
import { EmailSettingsTab, type EmailSettings } from "./EmailSettingsTab";
import { SmsSettingsTab, type SmsSettings } from "./SmsSettingsTab";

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
  const { toast } = useToast();

  const { data: savedEmailSettings, isLoading: loadingEmail } = usePlatformSettingsValue<EmailSettings>("email_settings");
  const { data: savedSmsSettings, isLoading: loadingSms, error } = usePlatformSettingsValue<SmsSettings>("sms_settings");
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
    setTestingEmail(true);
    try {
      const { testIntegrationConnection } = await import("@/lib/api/platform");
      const result = await testIntegrationConnection("email", emailSettings.provider, {
        smtpHost: emailSettings.smtp_host,
        smtpPort: emailSettings.smtp_port,
        smtpUsername: emailSettings.smtp_user,
        smtpPassword: emailSettings.smtp_password,
      });
      if (result.success) {
        toast({ title: "Email connection verified", description: result.message });
      } else {
        toast({ title: "Email test failed", description: result.error, variant: "destructive" });
      }
    } catch (err) {
      toast({ title: "Email test failed", description: String(err), variant: "destructive" });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleTestSms = async () => {
    setTestingSms(true);
    try {
      const { testIntegrationConnection } = await import("@/lib/api/platform");
      const result = await testIntegrationConnection("sms", smsSettings.provider, {
        apiKey: smsSettings.api_key,
        // Africa's Talking username is captured in the api_secret field (see
        // SmsSettingsTab "Username" input); sender_id is the alphanumeric tag.
        username: smsSettings.api_secret,
      });
      if (result.success) {
        toast({ title: "SMS connection verified", description: result.message });
      } else {
        toast({ title: "SMS test failed", description: result.error, variant: "destructive" });
      }
    } catch (err) {
      toast({ title: "SMS test failed", description: String(err), variant: "destructive" });
    } finally {
      setTestingSms(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }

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

          <TabsContent value="email">
            <EmailSettingsTab
              settings={emailSettings}
              onSettingsChange={setEmailSettings}
              onSave={handleSaveEmail}
              isSaving={saveMutation.isPending}
              testEmail={testEmail}
              onTestEmailChange={setTestEmail}
              onTestEmail={handleTestEmail}
              testingEmail={testingEmail}
            />
          </TabsContent>

          <TabsContent value="sms">
            <SmsSettingsTab
              settings={smsSettings}
              onSettingsChange={setSmsSettings}
              onSave={handleSaveSms}
              isSaving={saveMutation.isPending}
              testPhone={testPhone}
              onTestPhoneChange={setTestPhone}
              onTestSms={handleTestSms}
              testingSms={testingSms}
            />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
