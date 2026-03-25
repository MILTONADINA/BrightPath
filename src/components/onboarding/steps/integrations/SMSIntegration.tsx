import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

const smsSchema = z.object({
  apiKey: z.string().min(10, "API key is required"),
  senderId: z.string().min(3, "Sender ID must be at least 3 characters").max(11),
  testPhone: z.string().regex(/^\+?[1-9]\d{1,14}$/, "Invalid phone number format"),
  testMessage: z.string().min(1, "Test message is required").max(160),
});

type SMSForm = z.infer<typeof smsSchema>;

interface TestResult {
  success: boolean;
  message: string;
  timestamp: string;
}

export function SMSIntegration({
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
  } = useForm<SMSForm>({
    resolver: zodResolver(smsSchema),
    defaultValues: {
      testMessage: "This is a test message from your school management system.",
    },
  });

  const onTest = async (data: SMSForm) => {
    setIsTesting(true);
    setTestResult(null);

    const startTime = Date.now();
    try {
      // Call real SMS test Edge Function
      // Call backend SMS test endpoint
      const response = await backendApi.post<{ success: boolean; message?: string }>(
        "/integrations/test/sms",
        {
          provider: "africas_talking",
          credentials: {
            apiKey: data.apiKey,
            senderId: data.senderId,
            testPhone: data.testPhone,
            testMessage: data.testMessage,
          }
        }
      );
      const testResult = response.data;

      const durationMs = Date.now() - startTime;
      const success = testResult?.success === true;
      const result: TestResult = {
        success,
        message: success
          ? testResult?.message || `Test SMS sent successfully to ${data.testPhone}`
          : testResult?.message || "Failed to send SMS. Please check your credentials",
        timestamp: new Date().toISOString(),
      };

      setTestResult(result);

      if (success) {
        await Analytics.trackIntegrationTestSucceeded("sms", durationMs, correlationId);
        toast({
          title: "Test Successful",
          description: result.message,
        });
      } else {
        await Analytics.trackIntegrationTestFailed("sms", "SEND_FAILED", result.message, correlationId);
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
      await Analytics.trackIntegrationTestFailed("sms", "TEST_ERROR", errorMessage, correlationId);
    } finally {
      setIsTesting(false);
    }
  };

  const onSubmit = async (data: SMSForm) => {
    setIsSaving(true);
    try {
      // Use Edge Function for secure credential storage
      await backendApi.post("/integrations/credentials", {
        type: "sms",
        provider: "africas_talking", 
        credentials: {
          apiKey: data.apiKey,
          senderId: data.senderId,
          // provider is embedded in the body.provider but logic might require it in credentials too depending on implementation
          // keeping it consistent with previous logic
        },
      });

      toast({
        title: "Success",
        description: "SMS settings saved securely",
      });

      onComplete();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save SMS settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>SMS Configuration</CardTitle>
        <CardDescription>
          Configure SMS gateway to send notifications and alerts
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <InfoIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              We support popular SMS providers like Africa's Talking, Twilio, and Infobip
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="apiKey">API Key *</Label>
            <Input
              id="apiKey"
              {...register("apiKey")}
              type="password"
              placeholder="Enter your SMS gateway API key"
              aria-invalid={!!errors.apiKey}
            />
            {errors.apiKey && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.apiKey.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="senderId">Sender ID *</Label>
            <Input
              id="senderId"
              {...register("senderId")}
              placeholder="e.g., SCHOOL"
              maxLength={11}
              aria-invalid={!!errors.senderId}
            />
            {errors.senderId && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.senderId.message}</Box>
            )}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Max 11 characters, alphanumeric only
            </Box>
          </Box>

          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="h4" sx={{ fontWeight: 500 }}>Test Your Setup</Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="testPhone">Test Phone Number *</Label>
              <Input
                id="testPhone"
                {...register("testPhone")}
                placeholder="+254700000000"
                aria-invalid={!!errors.testPhone}
              />
              {errors.testPhone && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.testPhone.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="testMessage">Test Message *</Label>
              <Textarea
                id="testMessage"
                {...register("testMessage")}
                maxLength={160}
                rows={3}
                aria-invalid={!!errors.testMessage}
              />
              {errors.testMessage && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.testMessage.message}</Box>
              )}
            </Box>
          </Box>

          {testResult && (
            <Alert variant={testResult.success ? "default" : "destructive"}>
              {testResult.success ? (
                <CheckCircleIcon sx={{ height: 16, width: 16 }} />
              ) : (
                <CancelIcon sx={{ height: 16, width: 16 }} />
              )}
              <AlertDescription>
                {testResult.message}
                <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', mt: 0.5, opacity: 0.7 }}>
                  {new Date(testResult.timestamp).toLocaleString()}
                </Box>
              </AlertDescription>
            </Alert>
          )}

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
            <Button
              type="button"
              variant="outline"
              onClick={handleSubmit(onTest)}
              disabled={isTesting}
            >
              {isTesting && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Send Test SMS
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Save Settings
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
