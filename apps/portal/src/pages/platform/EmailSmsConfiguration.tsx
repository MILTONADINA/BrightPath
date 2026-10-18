/**
 * Email & SMS Configuration
 * Platform Admin - Configure email and SMS providers
 */

import { useState } from "react";
import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import Box from "@mui/material/Box";
import { EmailSettingsTab, type EmailSettings } from "./EmailSettingsTab";
import { SmsSettingsTab, type SmsSettings } from "./SmsSettingsTab";

const DEFAULT_EMAIL: EmailSettings = {
  smtp_host: "",
  smtp_port: 587,
  smtp_user: "",
  smtp_password: "",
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

  const [emailSettings, setEmailSettings] = useState<EmailSettings>(DEFAULT_EMAIL);
  const [smsSettings, setSmsSettings] = useState<SmsSettings>(DEFAULT_SMS);
  const [testPhone, setTestPhone] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);
  const [testingSms, setTestingSms] = useState(false);

  const handleTestEmail = async () => {
    setTestingEmail(true);
    try {
      const { testIntegrationConnection } = await import("@/lib/api/platform");
      const result = await testIntegrationConnection("email", "smtp", {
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

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Email &amp; SMS Configuration</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Probe email and SMS provider credentials without storing them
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
              onTestEmail={() => { void handleTestEmail(); /* handleTestEmail catches its own errors */ }}
              testingEmail={testingEmail}
            />
          </TabsContent>

          <TabsContent value="sms">
            <SmsSettingsTab
              settings={smsSettings}
              onSettingsChange={setSmsSettings}
              testPhone={testPhone}
              onTestPhoneChange={setTestPhone}
              onTestSms={() => { void handleTestSms(); /* handleTestSms catches its own errors */ }}
              testingSms={testingSms}
            />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
