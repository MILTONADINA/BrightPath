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
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

const mpesaSchema = z.object({
  shortcode: z.string().min(5, "Shortcode must be at least 5 characters"),
  consumerKey: z.string().min(10, "Consumer key is required"),
  consumerSecret: z.string().min(10, "Consumer secret is required"),
  passkey: z.string().min(10, "Passkey is required"),
  isSandbox: z.boolean(),
});

type MPesaForm = z.infer<typeof mpesaSchema>;

interface TestResult {
  success: boolean;
  message: string;
  timestamp: string;
}

export function MPesaIntegration({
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
    setValue,
    watch,
    formState: { errors },
  } = useForm<MPesaForm>({
    resolver: zodResolver(mpesaSchema),
    defaultValues: {
      isSandbox: true,
    },
  });

  const isSandbox = watch("isSandbox");

  const onTest = async (data: MPesaForm) => {
    setIsTesting(true);
    setTestResult(null);

    const startTime = Date.now();
    try {
      // Test M-Pesa connection using edge function
      const response = await backendApi.post<{ success: boolean; message?: string; error?: string }>(
        "/integrations/test/mpesa",
        {
          provider: "mpesa",
          credentials: {
            consumerKey: data.consumerKey,
            consumerSecret: data.consumerSecret,
            isSandbox: data.isSandbox,
            shortcode: data.shortcode,
            passkey: data.passkey,
          },
        }
      );
      const testResult = response.data;

      const durationMs = Date.now() - startTime;
      const success = testResult?.success === true;
      const result: TestResult = {
        success,
        message: success
          ? testResult?.message || "Successfully connected to M-Pesa API"
          : testResult?.error || testResult?.message || "Failed to authenticate. Please check your credentials",
        timestamp: new Date().toISOString(),
      };

      setTestResult(result);

      if (success) {
        await Analytics.trackIntegrationTestSucceeded("mpesa", durationMs, correlationId);
        toast({
          title: "Test Successful",
          description: "M-Pesa connection verified",
        });
      } else {
        await Analytics.trackIntegrationTestFailed("mpesa", "AUTH_FAILED", result.message, correlationId);
        toast({
          title: "Test Failed",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      const _durationMs = Date.now() - startTime;
      const result: TestResult = {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Test failed",
        timestamp: new Date().toISOString(),
      };
      setTestResult(result);

      const errorMessage = error instanceof Error ? error.message : String(error);
      await Analytics.trackIntegrationTestFailed("mpesa", "TEST_ERROR", errorMessage, correlationId);

      toast({
        title: "Test Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const onSubmit = async (data: MPesaForm) => {
    setIsSaving(true);
    try {
      // Use Edge Function for secure credential storage
      await backendApi.post("/integrations/credentials", {
        type: "mpesa",
        provider: "mpesa",
        credentials: {
          shortcode: data.shortcode,
          consumerKey: data.consumerKey,
          consumerSecret: data.consumerSecret,
          passkey: data.passkey,
          isSandbox: data.isSandbox,
        },
      });

      toast({
        title: "Success",
        description: "M-Pesa settings saved securely",
      });

      onComplete();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save M-Pesa settings:", error);
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save M-Pesa settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>M-Pesa Configuration</CardTitle>
        <CardDescription>
          Connect your M-Pesa account to accept payments from students and parents
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <InfoIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Get your M-Pesa credentials from the{" "}
              <a
                href="https://developer.safaricom.co.ke"
                target="_blank"
                rel="noopener noreferrer"
                sx={{ textDecoration: 'underline' }}
              >
                Safaricom Developer Portal
              </a>
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
            <Switch
              id="sandbox"
              checked={isSandbox}
              onCheckedChange={(checked) => setValue("isSandbox", checked)}
            />
            <Label htmlFor="sandbox">Use Sandbox (Test Mode)</Label>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="shortcode">Business Shortcode *</Label>
            <Input
              id="shortcode"
              {...register("shortcode")}
              placeholder="e.g., 174379"
              aria-invalid={!!errors.shortcode}
            />
            {errors.shortcode && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.shortcode.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="consumerKey">Consumer Key *</Label>
            <Input
              id="consumerKey"
              {...register("consumerKey")}
              type="password"
              placeholder="Enter your consumer key"
              aria-invalid={!!errors.consumerKey}
            />
            {errors.consumerKey && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.consumerKey.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="consumerSecret">Consumer Secret *</Label>
            <Input
              id="consumerSecret"
              {...register("consumerSecret")}
              type="password"
              placeholder="Enter your consumer secret"
              aria-invalid={!!errors.consumerSecret}
            />
            {errors.consumerSecret && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.consumerSecret.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="passkey">Passkey *</Label>
            <Input
              id="passkey"
              {...register("passkey")}
              type="password"
              placeholder="Enter your passkey"
              aria-invalid={!!errors.passkey}
            />
            {errors.passkey && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.passkey.message}</Box>
            )}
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
              Test Connection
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
