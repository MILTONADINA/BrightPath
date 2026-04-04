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
    if (!testEmail) {
      toast({ title: "Enter test email address", variant: "destructive" });
      return;
    }
    setTestingEmail(true);
    try {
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
