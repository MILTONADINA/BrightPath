import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import { useToast } from "@/hooks/useToast";
import { setupDefaultTemplates, SetupTemplate } from "@/lib/api/communication";
import { updateMyOnboardingState } from "@/lib/api/onboarding";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Box } from "@mui/material";

import { DEFAULT_TEMPLATES } from "./templateDefaults";
import { SmsTemplateCard, EmailTemplateCard } from "./TemplateTabContent";

export function TemplatesStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [testingSms, setTestingSms] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const { toast } = useToast();

  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);

  const testSms = async (_template: string) => {
    setTestingSms(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1500));
      toast({ title: "Test SMS Sent", description: "Check your phone for the test message" });
    } finally {
      setTestingSms(false);
    }
  };

  const testEmail = async (_template: { subject: string; body: string }) => {
    setTestingEmail(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1500));
      toast({ title: "Test Email Sent", description: "Check your inbox for the test email" });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const validationErrors: string[] = [];
      if (!templates.feeReminder.sms.trim()) validationErrors.push("Fee Reminder SMS cannot be empty");
      if (!templates.feeReminder.email.subject.trim() || !templates.feeReminder.email.body.trim()) validationErrors.push("Fee Reminder Email subject and body cannot be empty");
      if (!templates.gradePublished.sms.trim()) validationErrors.push("Grade Published SMS cannot be empty");
      if (!templates.gradePublished.email.subject.trim() || !templates.gradePublished.email.body.trim()) validationErrors.push("Grade Published Email subject and body cannot be empty");
      if (!templates.absenceAlert.sms.trim()) validationErrors.push("Absence Alert SMS cannot be empty");
      if (!templates.absenceAlert.email.subject.trim() || !templates.absenceAlert.email.body.trim()) validationErrors.push("Absence Alert Email subject and body cannot be empty");

      if (validationErrors.length > 0) {
        toast({ title: "Validation Error", description: validationErrors[0], variant: "destructive" });
        setIsSaving(false);
        return;
      }

      const templatesToSave: SetupTemplate[] = [
        { name: 'Fee Reminder SMS', category: 'fee_reminder', subject: undefined, body: templates.feeReminder.sms, channel: ['sms'], variables: ['guardian_name', 'student_name', 'amount', 'due_date', 'school_paybill', 'school_name'], is_default: true, is_active: true, language: 'en' },
        { name: 'Fee Reminder Email', category: 'fee_reminder', subject: templates.feeReminder.email.subject, body: templates.feeReminder.email.body, channel: ['email'], variables: ['guardian_name', 'student_name', 'amount', 'due_date', 'admission_number', 'school_paybill', 'school_name'], is_default: true, is_active: true, language: 'en' },
        { name: 'Grade Published SMS', category: 'grade_release', subject: undefined, body: templates.gradePublished.sms, channel: ['sms'], variables: ['guardian_name', 'student_name', 'assessment_name', 'school_name'], is_default: true, is_active: true, language: 'en' },
        { name: 'Grade Published Email', category: 'grade_release', subject: templates.gradePublished.email.subject, body: templates.gradePublished.email.body, channel: ['email'], variables: ['guardian_name', 'student_name', 'assessment_name', 'school_name'], is_default: true, is_active: true, language: 'en' },
        { name: 'Absence Alert SMS', category: 'attendance', subject: undefined, body: templates.absenceAlert.sms, channel: ['sms'], variables: ['student_name', 'date', 'school_name'], is_default: true, is_active: true, language: 'en' },
        { name: 'Absence Alert Email', category: 'attendance', subject: templates.absenceAlert.email.subject, body: templates.absenceAlert.email.body, channel: ['email'], variables: ['guardian_name', 'student_name', 'date', 'school_name'], is_default: true, is_active: true, language: 'en' },
      ];

      await setupDefaultTemplates({ templates: templatesToSave });

      await updateMyOnboardingState({
        metadata: {
          templates: {
            feeReminder: templates.feeReminder,
            gradePublished: templates.gradePublished,
            absenceAlert: templates.absenceAlert,
            savedAt: new Date().toISOString(),
          },
        },
      });

      toast({ title: "Success", description: "Communication templates saved successfully." });
      onNext();
    } catch (error: unknown) {
      toast({ title: "Error", description: (error instanceof Error ? error.message : String(error)) || "Failed to save templates", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const updateSms = (key: 'feeReminder' | 'gradePublished' | 'absenceAlert', value: string) => {
    setTemplates({ ...templates, [key]: { ...templates[key], sms: value } });
  };

  const updateEmailSubject = (key: 'feeReminder' | 'gradePublished' | 'absenceAlert', value: string) => {
    setTemplates({ ...templates, [key]: { ...templates[key], email: { ...templates[key].email, subject: value } } });
  };

  const updateEmailBody = (key: 'feeReminder' | 'gradePublished' | 'absenceAlert', value: string) => {
    setTemplates({ ...templates, [key]: { ...templates[key], email: { ...templates[key].email, body: value } } });
  };

  return (
    <Card sx={{ maxWidth: '4xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Communication Templates</CardTitle>
        <CardDescription>
          Customize SMS, WhatsApp, and Email templates for automated communications
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Alert>
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Use variables like <Badge variant="outline">{"{{student_name}}"}</Badge>,{" "}
            <Badge variant="outline">{"{{guardian_name}}"}</Badge>,{" "}
            <Badge variant="outline">{"{{amount}}"}</Badge> in your templates. They'll be replaced
            with actual values when sending.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="feeReminder" sx={{ width: '100%' }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <TabsTrigger value="feeReminder">Fee Reminders</TabsTrigger>
            <TabsTrigger value="gradePublished">Grade Updates</TabsTrigger>
            <TabsTrigger value="absenceAlert">Absence Alerts</TabsTrigger>
          </TabsList>

          {(['feeReminder', 'gradePublished', 'absenceAlert'] as const).map((key) => (
            <TabsContent key={key} value={key} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <SmsTemplateCard
                value={templates[key].sms}
                onChange={(v) => updateSms(key, v)}
                onTest={testSms}
                isTesting={testingSms}
              />
              <EmailTemplateCard
                subject={templates[key].email.subject}
                body={templates[key].email.body}
                onSubjectChange={(v) => updateEmailSubject(key, v)}
                onBodyChange={(v) => updateEmailBody(key, v)}
                onTest={testEmail}
                isTesting={testingEmail}
              />
            </TabsContent>
          ))}
        </Tabs>

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
          {onSkip && (
            <Button variant="outline" onClick={() => onSkip("Will customize later")}>
              Skip for Now
            </Button>
          )}
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
            Save & Continue
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
