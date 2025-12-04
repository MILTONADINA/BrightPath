import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Analytics } from "@/lib/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, XCircle, Info } from "lucide-react";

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
      const { data: testResult, error } = await supabase.functions.invoke("test-mpesa-connection", {
        body: {
          shortcode: data.shortcode,
          consumer_key: data.consumerKey,
          consumer_secret: data.consumerSecret,
          is_sandbox: data.isSandbox,
        },
      });

      const durationMs = Date.now() - startTime;
      const success = !error && testResult?.success === true;
      const result: TestResult = {
        success,
        message: success
          ? testResult?.message || "Successfully connected to M-Pesa API"
          : error?.message || testResult?.error || "Failed to authenticate. Please check your credentials",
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
      const durationMs = Date.now() - startTime;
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
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("No tenant found");

      // Save M-Pesa settings
      const { error } = await supabase
        .from("mpesa_settings")
        .upsert({
          tenant_id: profile.tenant_id,
          shortcode: data.shortcode,
          consumer_key: data.consumerKey,
          consumer_secret: data.consumerSecret,
          passkey: data.passkey,
          is_sandbox: data.isSandbox,
          is_enabled: true,
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "M-Pesa settings saved successfully",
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Get your M-Pesa credentials from the{" "}
              <a
                href="https://developer.safaricom.co.ke"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Safaricom Developer Portal
              </a>
            </AlertDescription>
          </Alert>

          <div className="flex items-center space-x-2">
            <Switch
              id="sandbox"
              checked={isSandbox}
              onCheckedChange={(checked) => setValue("isSandbox", checked)}
            />
            <Label htmlFor="sandbox">Use Sandbox (Test Mode)</Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="shortcode">Business Shortcode *</Label>
            <Input
              id="shortcode"
              {...register("shortcode")}
              placeholder="e.g., 174379"
              aria-invalid={!!errors.shortcode}
            />
            {errors.shortcode && (
              <p className="text-sm text-destructive">{errors.shortcode.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="consumerKey">Consumer Key *</Label>
            <Input
              id="consumerKey"
              {...register("consumerKey")}
              type="password"
              placeholder="Enter your consumer key"
              aria-invalid={!!errors.consumerKey}
            />
            {errors.consumerKey && (
              <p className="text-sm text-destructive">{errors.consumerKey.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="consumerSecret">Consumer Secret *</Label>
            <Input
              id="consumerSecret"
              {...register("consumerSecret")}
              type="password"
              placeholder="Enter your consumer secret"
              aria-invalid={!!errors.consumerSecret}
            />
            {errors.consumerSecret && (
              <p className="text-sm text-destructive">{errors.consumerSecret.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="passkey">Passkey *</Label>
            <Input
              id="passkey"
              {...register("passkey")}
              type="password"
              placeholder="Enter your passkey"
              aria-invalid={!!errors.passkey}
            />
            {errors.passkey && (
              <p className="text-sm text-destructive">{errors.passkey.message}</p>
            )}
          </div>

          {testResult && (
            <Alert variant={testResult.success ? "default" : "destructive"}>
              {testResult.success ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              <AlertDescription>
                {testResult.message}
                <span className="block text-xs mt-1 opacity-70">
                  {new Date(testResult.timestamp).toLocaleString()}
                </span>
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2 justify-end pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleSubmit(onTest)}
              disabled={isTesting}
            >
              {isTesting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Test Connection
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Settings
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
