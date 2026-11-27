import { useState } from "react";
import InfoIcon from "@mui/icons-material/Info";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import { EmailTestSection } from "./EmailTestSection";

const emailSchema = z.object({
  smtpHost: z.string().min(3, "SMTP host is required"),
  smtpPort: z.string().regex(/^\d+$/, "Must be a valid port number"),
  smtpUsername: z.string().min(3, "Username is required"),
  smtpPassword: z.string().min(1, "Password is required"),
  fromEmail: z.string().email("Invalid email address"),
  fromName: z.string().min(2, "From name is required"),
  testEmail: z.string().email("Invalid email address"),
  testSubject: z.string().min(1, "Subject is required"),
  testMessage: z.string().min(1, "Message is required"),
});

type EmailForm = z.infer<typeof emailSchema>;

interface TestResult {
  success: boolean;
  message: string;
  timestamp: string;
  dkimValid?: boolean;
  spfValid?: boolean;
}

export function EmailIntegration({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailForm>({
    resolver: zodFormResolver(emailSchema),
    defaultValues: {
      smtpPort: "587",
      testSubject: "Test Email from School System",
      testMessage: "This is a test email to verify your email configuration is working correctly.",
    },
  });

  const onTest = async (data: EmailForm) => {
    setIsTesting(true);
    setTestResult(null);

    const startTime = Date.now();
    try {
      // Call backend Email test endpoint
      const response = await backendApi.post<{
        success: boolean;
        message?: string;
        dkim_valid?: boolean;
        spf_valid?: boolean;
      }>("/integrations/test/email", {
        provider: "smtp",
        credentials: {
          smtpHost: data.smtpHost,
          smtpPort: parseInt(data.smtpPort),
          smtpUsername: data.smtpUsername,
          smtpPassword: data.smtpPassword,
          fromEmail: data.fromEmail,
          fromName: data.fromName,
          testEmail: data.testEmail,
          testSubject: data.testSubject,
          testMessage: data.testMessage,
        }
      });
      const testResult = response.data;

      const durationMs = Date.now() - startTime;
      const success = testResult?.success === true;

      const result: TestResult = {
        success,
        message: success
          ? testResult?.message || `Test email sent successfully to ${data.testEmail}`
          : testResult?.message || "Failed to send email. Please check your SMTP credentials",
        timestamp: new Date().toISOString(),
        dkimValid: testResult?.dkim_valid,
        spfValid: testResult?.spf_valid,
      };

      setTestResult(result);

      if (success) {
        await Analytics.trackIntegrationTestSucceeded("email", durationMs, correlationId);
        toast({
          title: "Test Successful",
          description: result.message,
        });
      } else {
        await Analytics.trackIntegrationTestFailed("email", "SEND_FAILED", result.message, correlationId);
        toast({
          title: "Test Failed",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      const result: TestResult = {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Test failed",
        timestamp: new Date().toISOString(),
      };
      setTestResult(result);

      const errorMessage = error instanceof Error ? error.message : String(error);
      await Analytics.trackIntegrationTestFailed("email", "TEST_ERROR", errorMessage, correlationId);
    } finally {
      setIsTesting(false);
    }
  };

  const onSubmit = async (data: EmailForm) => {
    setIsSaving(true);
    try {
      // Use Edge Function for secure credential storage
      await backendApi.post("/integrations/credentials", {
        type: "email",
        provider: "smtp",
        credentials: {
          smtpHost: data.smtpHost,
          smtpPort: parseInt(data.smtpPort),
          smtpUsername: data.smtpUsername,
          smtpPassword: data.smtpPassword,
          fromEmail: data.fromEmail,
          fromName: data.fromName,
          useTls: true,
        },
      });

      toast({
        title: "Success",
        description: "Email settings saved securely",
      });

      onComplete();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save email settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email Configuration</CardTitle>
        <CardDescription>
          Configure SMTP settings to send emails to students, parents, and staff
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <InfoIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Use a transactional email service like SendGrid, Mailgun, or Amazon SES for best deliverability
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="smtpHost">SMTP Host *</Label>
              <Input
                id="smtpHost"
                {...register("smtpHost")}
                placeholder="smtp.gmail.com"
                aria-invalid={!!errors.smtpHost}
              />
              {errors.smtpHost && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.smtpHost.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="smtpPort">SMTP Port *</Label>
              <Input
                id="smtpPort"
                {...register("smtpPort")}
                placeholder="587"
                aria-invalid={!!errors.smtpPort}
              />
              {errors.smtpPort && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.smtpPort.message}</Box>
              )}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="smtpUsername">SMTP Username *</Label>
            <Input
              id="smtpUsername"
              {...register("smtpUsername")}
              placeholder="your-email@example.com"
              aria-invalid={!!errors.smtpUsername}
            />
            {errors.smtpUsername && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.smtpUsername.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="smtpPassword">SMTP Password *</Label>
            <Input
              id="smtpPassword"
              {...register("smtpPassword")}
              type="password"
              placeholder="Enter your SMTP password"
              aria-invalid={!!errors.smtpPassword}
            />
            {errors.smtpPassword && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.smtpPassword.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="fromEmail">From Email *</Label>
              <Input
                id="fromEmail"
                {...register("fromEmail")}
                type="email"
                placeholder="noreply@yourschool.com"
                aria-invalid={!!errors.fromEmail}
              />
              {errors.fromEmail && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.fromEmail.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="fromName">From Name *</Label>
              <Input
                id="fromName"
                {...register("fromName")}
                placeholder="Your School Name"
                aria-invalid={!!errors.fromName}
              />
              {errors.fromName && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.fromName.message}</Box>
              )}
            </Box>
          </Box>

          <EmailTestSection
            register={register}
            errors={errors}
            testResult={testResult}
            isTesting={isTesting}
            isSaving={isSaving}
            onTest={() => { void handleSubmit(onTest)(); }}
          />
        </Box>
      </CardContent>
    </Card>
  );
}
