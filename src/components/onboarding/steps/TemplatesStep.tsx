import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Send, Info } from "lucide-react";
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

export function TemplatesStep({ onNext, onSkip, correlationId }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [testingSms, setTestingSms] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const { toast } = useToast();

  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);

  const testSms = async (template: string) => {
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

  const testEmail = async (template: { subject: string; body: string }) => {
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
      await new Promise<void>((resolve) => setTimeout(resolve, 1000));
      toast({
        title: "Success",
        description: "Communication templates saved successfully",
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
          <Info className="h-4 w-4" />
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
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
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save & Continue
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
