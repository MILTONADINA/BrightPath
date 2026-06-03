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

const whatsappSchema = z.object({
  businessId: z.string().min(10, "Business ID is required"),
  accessToken: z.string().min(10, "Access token is required"),
  phoneNumberId: z.string().min(10, "Phone number ID is required"),
  testPhone: z.string().regex(/^\+?[1-9]\d{1,14}$/, "Invalid phone number format"),
  testMessage: z.string().min(1, "Test message is required"),
});

type WhatsAppForm = z.infer<typeof whatsappSchema>;

interface TestResult {
  success: boolean;
  message: string;
  timestamp: string;
}

export function WhatsAppIntegration({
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
  } = useForm<WhatsAppForm>({
    resolver: zodResolver(whatsappSchema),
    defaultValues: {
      testMessage: "Hello! This is a test message from your school.",
    },
  });

  const onTest = async (data: WhatsAppForm) => {
    setIsTesting(true);
    setTestResult(null);

    const startTime = Date.now();
    try {
      // Call backend WhatsApp test endpoint
      const response = await backendApi.post<{ success: boolean; message?: string }>(
        "/integrations/test/whatsapp",
        {
          provider: "meta",
          credentials: {
            businessId: data.businessId,
            accessToken: data.accessToken,
            phoneNumberId: data.phoneNumberId,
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
          ? testResult?.message || `Test WhatsApp message sent successfully to ${data.testPhone}`
          : testResult?.message || "Failed to send WhatsApp message. Please verify your credentials",
        timestamp: new Date().toISOString(),
      };

      setTestResult(result);

      if (success) {
        await Analytics.trackIntegrationTestSucceeded("whatsapp", durationMs, correlationId);
        toast({
          title: "Test Successful",
          description: result.message,
        });
      } else {
        await Analytics.trackIntegrationTestFailed("whatsapp", "SEND_FAILED", result.message, correlationId);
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
      await Analytics.trackIntegrationTestFailed("whatsapp", "TEST_ERROR", errorMessage, correlationId);
    } finally {
      setIsTesting(false);
    }
  };

  const onSubmit = async (data: WhatsAppForm) => {
    setIsSaving(true);
    try {
      // Use Edge Function for secure credential storage
      await backendApi.post("/integrations/credentials", {
        type: "whatsapp",
        provider: "meta",
        credentials: {
          businessId: data.businessId,
          accessToken: data.accessToken,
          phoneNumberId: data.phoneNumberId,
        },
      });

      toast({
        title: "Success",
        description: "WhatsApp settings saved securely",
      });

      onComplete();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save WhatsApp settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>WhatsApp Business Configuration</CardTitle>
        <CardDescription>
          Connect WhatsApp Business API to send messages and notifications
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <InfoIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Get your WhatsApp Business credentials from the{" "}
              <a
                href="https://business.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                sx={{ textDecoration: 'underline' }}
              >
                Meta Business Suite
              </a>
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="businessId">WhatsApp Business Account ID *</Label>
            <Input
              id="businessId"
              {...register("businessId")}
              placeholder="Enter your business account ID"
              aria-invalid={!!errors.businessId}
            />
            {errors.businessId && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.businessId.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="accessToken">Access Token *</Label>
            <Input
              id="accessToken"
              {...register("accessToken")}
              type="password"
              placeholder="Enter your access token"
              aria-invalid={!!errors.accessToken}
            />
            {errors.accessToken && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.accessToken.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="phoneNumberId">Phone Number ID *</Label>
            <Input
              id="phoneNumberId"
              {...register("phoneNumberId")}
              placeholder="Enter your phone number ID"
              aria-invalid={!!errors.phoneNumberId}
            />
            {errors.phoneNumberId && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.phoneNumberId.message}</Box>
            )}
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
              Send Test Message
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
