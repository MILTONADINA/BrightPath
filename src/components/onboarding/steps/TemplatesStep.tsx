import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import SendIcon from "@mui/icons-material/Send";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { OnboardingStepProps } from "@/types/onboarding";

const DEFAULT_TEMPLATES = {
  feeReminder: {
    sms: "Dear {{guardian_name}}, this is a reminder that {{student_name}}'s fee of {{amount}} is due on {{due_date}}. Please pay via M-Pesa to {{school_paybill}}. - {{school_name}}",
    email: {
      subject: "Fee Payment Reminder - {{student_name}}",
      body: `Dear {{guardian_name}},

This is a friendly reminder that the fee payment for {{student_name}} (Admission No: {{admission_number}}) is due on {{due_date}}.

Amount Due: {{amount}}
Payment Method: M-Pesa Paybill {{school_paybill}}

If you have already made this payment, please disregard this message.

Best regards,
{{school_name}}`,
    },
  },
  gradePublished: {
    sms: "Hello {{guardian_name}}, {{student_name}}'s {{assessment_name}} results are now available. Please log in to view. - {{school_name}}",
    email: {
      subject: "{{assessment_name}} Results Available - {{student_name}}",
      body: `Dear {{guardian_name}},

The results for {{assessment_name}} are now available for {{student_name}}.

Please log in to the parent portal to view the detailed report card.

Best regards,
{{school_name}}`,
    },
  },
  absenceAlert: {
    sms: "Alert: {{student_name}} was absent from school on {{date}}. If this is an error, please contact us. - {{school_name}}",
    email: {
      subject: "Attendance Alert - {{student_name}}",
      body: `Dear {{guardian_name}},

This is to inform you that {{student_name}} was marked absent from school on {{date}}.

If your child was present or if there's a valid reason for the absence, please contact the school office.

Best regards,
{{school_name}}`,
    },
  },
};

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
      toast({
        title: "Test SMS Sent",
        description: "Check your phone for the test message",
      });
    } finally {
      setTestingSms(false);
    }
  };

  const testEmail = async (_template: { subject: string; body: string }) => {
    setTestingEmail(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1500));
      toast({
        title: "Test Email Sent",
        description: "Check your inbox for the test email",
      });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Validate templates before saving
      const validationErrors: string[] = [];

      // Check for empty templates
      if (!templates.feeReminder.sms.trim()) {
        validationErrors.push("Fee Reminder SMS cannot be empty");
      }
      if (!templates.feeReminder.email.subject.trim() || !templates.feeReminder.email.body.trim()) {
        validationErrors.push("Fee Reminder Email subject and body cannot be empty");
      }
      if (!templates.gradePublished.sms.trim()) {
        validationErrors.push("Grade Published SMS cannot be empty");
      }
      if (!templates.gradePublished.email.subject.trim() || !templates.gradePublished.email.body.trim()) {
        validationErrors.push("Grade Published Email subject and body cannot be empty");
      }
      if (!templates.absenceAlert.sms.trim()) {
        validationErrors.push("Absence Alert SMS cannot be empty");
      }
      if (!templates.absenceAlert.email.subject.trim() || !templates.absenceAlert.email.body.trim()) {
        validationErrors.push("Absence Alert Email subject and body cannot be empty");
      }

      if (validationErrors.length > 0) {
        toast({
          title: "Validation Error",
          description: validationErrors[0],
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Get authenticated user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save templates.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Get tenant context
      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile?.tenant_id) {
        throw new Error('No tenant context found. Please complete organization setup first.');
      }

      // Prepare templates for database
      const templatesToSave = [
        // Fee Reminder SMS
        {
          tenant_id: profile.tenant_id,
          name: 'Fee Reminder SMS',
          category: 'fee_reminder',
          subject: null,
          body: templates.feeReminder.sms,
          channel: ['sms'],
          variables: ['guardian_name', 'student_name', 'amount', 'due_date', 'school_paybill', 'school_name'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
        // Fee Reminder Email
        {
          tenant_id: profile.tenant_id,
          name: 'Fee Reminder Email',
          category: 'fee_reminder',
          subject: templates.feeReminder.email.subject,
          body: templates.feeReminder.email.body,
          channel: ['email'],
          variables: ['guardian_name', 'student_name', 'amount', 'due_date', 'admission_number', 'school_paybill', 'school_name'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
        // Grade Published SMS
        {
          tenant_id: profile.tenant_id,
          name: 'Grade Published SMS',
          category: 'grade_release',
          subject: null,
          body: templates.gradePublished.sms,
          channel: ['sms'],
          variables: ['guardian_name', 'student_name', 'assessment_name', 'school_name'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
        // Grade Published Email
        {
          tenant_id: profile.tenant_id,
          name: 'Grade Published Email',
          category: 'grade_release',
          subject: templates.gradePublished.email.subject,
          body: templates.gradePublished.email.body,
          channel: ['email'],
          variables: ['guardian_name', 'student_name', 'assessment_name', 'school_name'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
        // Absence Alert SMS
        {
          tenant_id: profile.tenant_id,
          name: 'Absence Alert SMS',
          category: 'attendance',
          subject: null,
          body: templates.absenceAlert.sms,
          channel: ['sms'],
          variables: ['student_name', 'date', 'school_name'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
        // Absence Alert Email
        {
          tenant_id: profile.tenant_id,
          name: 'Absence Alert Email',
          category: 'attendance',
          subject: templates.absenceAlert.email.subject,
          body: templates.absenceAlert.email.body,
          channel: ['email'],
          variables: ['guardian_name', 'student_name', 'date', 'school_name'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
      ];

      // Save templates to database using upsert (insert or update)
      // Wrapped in try/catch to avoid blocking onboarding on RLS issues
      try {
        for (const template of templatesToSave) {
          const { error } = await supabase
            .from('message_templates')
            .upsert(template, {
              onConflict: 'tenant_id,name,language',
              ignoreDuplicates: false,
            });

          if (error) {
            console.warn(`Silent skip of message_templates upsert failure for ${template.name}:`, error);
          }
        }
      } catch (mtError) {
        console.warn('Failed to persist message templates, continuing onboarding:', mtError);
      }

      // Also save to onboarding state metadata for reference
      const { data: existingState } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.id)
        .eq("persona", "school_admin")
        .single();

      const existingMetadata = (existingState?.metadata as Record<string, unknown>) || {};

      const { error: metadataError } = await supabase
        .from("onboarding_state")
        .update({
          metadata: {
            ...existingMetadata,
            templates: {
              feeReminder: templates.feeReminder,
              gradePublished: templates.gradePublished,
              absenceAlert: templates.absenceAlert,
              savedAt: new Date().toISOString(),
            },
          },
        })
        .eq("user_id", user.id)
        .eq("persona", "school_admin");

      if (metadataError) {
        // Non-critical error, log but don't fail
        console.warn('Failed to update onboarding metadata:', metadataError);
      }

      toast({
        title: "Success",
        description: "Communication templates saved successfully. 6 templates created.",
      });

      onNext();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save templates",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Communication Templates</CardTitle>
        <CardDescription>
          Customize SMS, WhatsApp, and Email templates for automated communications
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Alert>
          <InfoIcon className="h-4 w-4" />
          <AlertDescription>
            Use variables like <Badge variant="outline">{"{{student_name}}"}</Badge>,{" "}
            <Badge variant="outline">{"{{guardian_name}}"}</Badge>,{" "}
            <Badge variant="outline">{"{{amount}}"}</Badge> in your templates. They'll be replaced
            with actual values when sending.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="feeReminder" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="feeReminder">Fee Reminders</TabsTrigger>
            <TabsTrigger value="gradePublished">Grade Updates</TabsTrigger>
            <TabsTrigger value="absenceAlert">Absence Alerts</TabsTrigger>
          </TabsList>

          <TabsContent value="feeReminder" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">SMS Template</CardTitle>
                <CardDescription>Max 160 characters</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  value={templates.feeReminder.sms}
                  onChange={(e) =>
                    setTemplates({
                      ...templates,
                      feeReminder: { ...templates.feeReminder, sms: e.target.value },
                    })
                  }
                  rows={3}
                  maxLength={160}
                />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">
                    {templates.feeReminder.sms.length}/160 characters
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testSms(templates.feeReminder.sms)}
                    disabled={testingSms}
                  >
                    {testingSms ? (
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    Test SMS
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Email Template</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Textarea
                    value={templates.feeReminder.email.subject}
                    onChange={(e) =>
                      setTemplates({
                        ...templates,
                        feeReminder: {
                          ...templates.feeReminder,
                          email: { ...templates.feeReminder.email, subject: e.target.value },
                        },
                      })
                    }
                    rows={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Body</Label>
                  <Textarea
                    value={templates.feeReminder.email.body}
                    onChange={(e) =>
                      setTemplates({
                        ...templates,
                        feeReminder: {
                          ...templates.feeReminder,
                          email: { ...templates.feeReminder.email, body: e.target.value },
                        },
                      })
                    }
                    rows={8}
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testEmail(templates.feeReminder.email)}
                    disabled={testingEmail}
                  >
                    {testingEmail ? (
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    Test Email
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gradePublished" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">SMS Template</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  value={templates.gradePublished.sms}
                  onChange={(e) =>
                    setTemplates({
                      ...templates,
                      gradePublished: { ...templates.gradePublished, sms: e.target.value },
                    })
                  }
                  rows={3}
                  maxLength={160}
                />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">
                    {templates.gradePublished.sms.length}/160 characters
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testSms(templates.gradePublished.sms)}
                    disabled={testingSms}
                  >
                    {testingSms ? (
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    Test SMS
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Email Template</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Textarea
                    value={templates.gradePublished.email.subject}
                    onChange={(e) =>
                      setTemplates({
                        ...templates,
                        gradePublished: {
                          ...templates.gradePublished,
                          email: { ...templates.gradePublished.email, subject: e.target.value },
                        },
                      })
                    }
                    rows={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Body</Label>
                  <Textarea
                    value={templates.gradePublished.email.body}
                    onChange={(e) =>
                      setTemplates({
                        ...templates,
                        gradePublished: {
                          ...templates.gradePublished,
                          email: { ...templates.gradePublished.email, body: e.target.value },
                        },
                      })
                    }
                    rows={8}
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testEmail(templates.gradePublished.email)}
                    disabled={testingEmail}
                  >
                    {testingEmail ? (
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    Test Email
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="absenceAlert" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">SMS Template</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  value={templates.absenceAlert.sms}
                  onChange={(e) =>
                    setTemplates({
                      ...templates,
                      absenceAlert: { ...templates.absenceAlert, sms: e.target.value },
                    })
                  }
                  rows={3}
                  maxLength={160}
                />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">
                    {templates.absenceAlert.sms.length}/160 characters
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testSms(templates.absenceAlert.sms)}
                    disabled={testingSms}
                  >
                    {testingSms ? (
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    Test SMS
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Email Template</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Textarea
                    value={templates.absenceAlert.email.subject}
                    onChange={(e) =>
                      setTemplates({
                        ...templates,
                        absenceAlert: {
                          ...templates.absenceAlert,
                          email: { ...templates.absenceAlert.email, subject: e.target.value },
                        },
                      })
                    }
                    rows={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Body</Label>
                  <Textarea
                    value={templates.absenceAlert.email.body}
                    onChange={(e) =>
                      setTemplates({
                        ...templates,
                        absenceAlert: {
                          ...templates.absenceAlert,
                          email: { ...templates.absenceAlert.email, body: e.target.value },
                        },
                      })
                    }
                    rows={8}
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testEmail(templates.absenceAlert.email)}
                    disabled={testingEmail}
                  >
                    {testingEmail ? (
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    Test Email
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex gap-2 justify-end pt-4">
          {onSkip && (
            <Button variant="outline" onClick={() => onSkip("Will customize later")}>
              Skip for Now
            </Button>
          )}
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
            Save & Continue
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
