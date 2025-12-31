import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getExternalLink } from "@/lib/external-links";
import { mpesaConfigSchema } from "@/lib/integration-validation";
import { getConfig } from "@/lib/config";
import { z } from 'zod';

export function MpesaIntegrationCard() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    shortcode: "",
    consumer_key: "",
    consumer_secret: "",
    passkey: "",
    is_sandbox: true,
  });

  // Fetch existing settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["mpesa-settings", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mpesa_settings")
        .select(`
          id,
          tenant_id,
          shortcode,
          consumer_key,
          consumer_secret,
          passkey,
          callback_url,
          provider,
          is_sandbox,
          is_enabled,
          created_at,
          updated_at
        `)
        .eq("tenant_id", profile?.tenant_id as string)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        shortcode: settings.shortcode || "",
        consumer_key: settings.consumer_key || "",
        consumer_secret: settings.consumer_secret || "",
        passkey: settings.passkey || "",
        is_sandbox: settings.is_sandbox ?? true,
      });
    }
  }, [settings]);

  // Save settings mutation
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { is_enabled: boolean }) => {
      const config = getConfig();
      const payload = {
        tenant_id: profile?.tenant_id,
        ...data,
        callback_url: `${window.location.origin}${config.integrations.mpesa.callbackPath}`,
      };

      if (settings?.id) {
        const { error } = await supabase
          .from("mpesa_settings")
          .update(payload)
          .eq("id", settings.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("mpesa_settings")
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mpesa-settings"] });
      toast.success("M-Pesa settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = async (enabled: boolean) => {
    await saveMutation.mutateAsync({ ...formData, is_enabled: enabled });
  };

  // Test connection mutation
  const testMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("test-mpesa-connection", {
        body: {
          shortcode: formData.shortcode,
          consumer_key: formData.consumer_key,
          consumer_secret: formData.consumer_secret,
          is_sandbox: formData.is_sandbox,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data?.success) {
        toast.success("M-Pesa connection test successful!");
      } else {
        toast.error(data?.error || "Connection test failed");
      }
    },
    onError: (error: Error) => {
      toast.error(`Connection test failed: ${error.message}`);
    },
  });

  const handleSave = () => {
    try {
      mpesaConfigSchema.parse(formData);
      saveMutation.mutate({ ...formData, is_enabled: settings?.is_enabled ?? false });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error("Invalid configuration");
      }
    }
  };

  const handleTest = () => {
    try {
      mpesaConfigSchema.parse(formData);
      testMutation.mutate();
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error("Please fill in all required fields");
      }
    }
  };

  const isConfigured = formData.shortcode && formData.consumer_key && formData.consumer_secret && formData.passkey;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-success/10 flex items-center justify-center">
              <SmartphoneIcon className="h-6 w-6 text-success" />
            </div>
            <div>
              <CardTitle>M-Pesa Integration</CardTitle>
              <CardDescription>
                Accept mobile money payments from parents
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isConfigured ? (
              <Badge variant="default" className="gap-1">
                <CheckCircleIcon className="h-3 w-3" />
                Configured
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1">
                <ErrorIcon className="h-3 w-3" />
                Not Configured
              </Badge>
            )}
            <Switch
              checked={settings?.is_enabled ?? false}
              onCheckedChange={handleToggle}
              disabled={!isConfigured || saveMutation.isPending}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="text-center py-8">
            <RefreshIcon className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
          </div>
        ) : (
          <>
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                Configure your Safaricom M-Pesa Daraja API credentials. Get them from the{" "}
                <a
                  href={getExternalLink('safaricom', 'developer')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Safaricom Developer Portal
                </a>.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="shortcode">Business Shortcode *</Label>
                <Input
                  id="shortcode"
                  placeholder="Enter your M-Pesa shortcode (e.g., 174379)"
                  value={formData.shortcode}
                  onChange={(e) => setFormData({ ...formData, shortcode: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="consumerKey">Consumer Key *</Label>
                <Input
                  id="consumerKey"
                  type="password"
                  placeholder="Enter consumer key"
                  value={formData.consumer_key}
                  onChange={(e) => setFormData({ ...formData, consumer_key: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="consumerSecret">Consumer Secret *</Label>
                <Input
                  id="consumerSecret"
                  type="password"
                  placeholder="Enter consumer secret"
                  value={formData.consumer_secret}
                  onChange={(e) => setFormData({ ...formData, consumer_secret: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="passkey">Passkey *</Label>
                <Input
                  id="passkey"
                  type="password"
                  placeholder="Enter passkey"
                  value={formData.passkey}
                  onChange={(e) => setFormData({ ...formData, passkey: e.target.value })}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="sandbox"
                  checked={formData.is_sandbox}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
                />
                <Label htmlFor="sandbox">Use Sandbox (Test Mode)</Label>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleTest}
                disabled={testMutation.isPending || !isConfigured}
              >
                {testMutation.isPending ? (
                  <>
                    <RefreshIcon className="h-4 w-4 mr-2 animate-spin" />
                    Testing...
                  </>
                ) : (
                  "Test Connection"
                )}
              </Button>
              <Button
                className="flex-1"
                onClick={handleSave}
                disabled={saveMutation.isPending || !isConfigured}
              >
                {saveMutation.isPending ? (
                  <>
                    <RefreshIcon className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Configuration"
                )}
              </Button>
            </div>

            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium mb-2">Features:</p>
              <ul className="space-y-1 text-muted-foreground">
                <li>• Automatic STK Push for payments</li>
                <li>• Real-time transaction updates</li>
                <li>• Automatic receipt generation</li>
                <li>• Invoice status tracking</li>
                <li>• Payment reconciliation</li>
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
