import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getExternalLink } from "@/lib/external-links";
import { mpesaConfigSchema } from "@/lib/integration-validation";
import {
  fetchMpesaSettings,
  upsertMpesaSettings,
  UpsertMpesaSettingsPayload,
} from "@/lib/api/settings";
import { z } from 'zod';

export function MpesaIntegrationCard() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    shortcode: "",
    consumer_key: "",
    consumer_secret: "",
    passkey: "",
    is_sandbox: true,
  });

  // Fetch existing settings via backend API
  const { data: settings, isLoading } = useQuery({
    queryKey: ["mpesa-settings"],
    queryFn: fetchMpesaSettings,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        shortcode: settings.shortcode || "",
        consumer_key: settings.consumer_key || "", // non-secret identifier, safe to show
        consumer_secret: "", // secret — never returned by the backend, blank-on-edit
        passkey: "", // secret — never returned by the backend, blank-on-edit
        is_sandbox: settings.environment === "sandbox",
      });
    }
  }, [settings]);

  // Save settings mutation via backend API.
  // Preserve-on-empty: omit secret fields when the user leaves them blank so the
  // backend keeps the stored value rather than overwriting it with an empty one.
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const payload: UpsertMpesaSettingsPayload = {
        consumer_key: data.consumer_key || settings?.consumer_key || "",
        ...(data.consumer_secret ? { consumer_secret: data.consumer_secret } : {}),
        ...(data.passkey ? { passkey: data.passkey } : {}),
        environment: data.is_sandbox ? "sandbox" : "production",
        shortcode: data.shortcode || undefined,
      };
      return upsertMpesaSettings(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mpesa-settings"] });
      toast.success("M-Pesa settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  // Test connection mutation
  const testMutation = useMutation({
    mutationFn: async () => {
      const data = await invokeEdgeFunction<{ success: boolean; error?: string }>("test-mpesa-connection", {
        shortcode: formData.shortcode,
        consumer_key: formData.consumer_key,
        consumer_secret: formData.consumer_secret,
        is_sandbox: formData.is_sandbox,
      });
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
      if (settings?.is_configured) {
        // Already configured: secrets are preserve-on-empty. Validate the strict
        // schema only for secret fields the user actually re-entered.
        mpesaConfigSchema
          .pick({ shortcode: true, consumer_key: true, is_sandbox: true })
          .parse(formData);
        if (formData.consumer_secret) {
          mpesaConfigSchema.pick({ consumer_secret: true }).parse(formData);
        }
        if (formData.passkey) {
          mpesaConfigSchema.pick({ passkey: true }).parse(formData);
        }
      } else {
        mpesaConfigSchema.parse(formData);
      }
      saveMutation.mutate(formData);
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

  // Saved-configuration state comes from the backend safe-view `is_configured`
  // flag (secrets are never returned); newly entered credentials also count.
  const isConfigured =
    settings?.is_configured ||
    !!((formData.shortcode || settings?.shortcode) && formData.consumer_key && formData.consumer_secret);

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ height: '3rem', width: '3rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'success.light', opacity: 0.9 }}>
              <SmartphoneIcon sx={{ height: '1.5rem', width: '1.5rem', color: 'success.main' }} />
            </Box>
            <Box>
              <CardTitle>M-Pesa Integration</CardTitle>
              <CardDescription>
                Accept mobile money payments from parents
              </CardDescription>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {isConfigured ? (
              <Badge variant="default" sx={{ gap: 0.5 }}>
                <CheckCircleIcon sx={{ height: '0.75rem', width: '0.75rem' }} />
                Configured
              </Badge>
            ) : (
              <Badge variant="secondary" sx={{ gap: 0.5 }}>
                <ErrorIcon sx={{ height: '0.75rem', width: '0.75rem' }} />
                Not Configured
              </Badge>
            )}
          </Box>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <RefreshIcon sx={{  height: '1.5rem', width: '1.5rem', mx: 'auto', color: 'text.secondary' ,  animation: 'spin 1s linear infinite'  }} />
          </Box>
        ) : (
          <>
            <Alert>
              <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
              <AlertDescription>
                Configure your Safaricom M-Pesa Daraja API credentials. Get them from the{" "}
                <Box component="a"
                  href={getExternalLink('safaricom', 'developer')}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textDecoration: 'underline' }}
                >
                  Safaricom Developer Portal
                </Box>.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="shortcode">Business Shortcode *</Label>
                <Input
                  id="shortcode"
                  placeholder="Enter your M-Pesa shortcode (e.g., 174379)"
                  value={formData.shortcode}
                  onChange={(e) => setFormData({ ...formData, shortcode: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="consumerKey">Consumer Key {settings?.consumer_key ? "(saved)" : "*"}</Label>
                <Input
                  id="consumerKey"
                  type="password"
                  placeholder={settings?.consumer_key ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : "Enter consumer key"}
                  value={formData.consumer_key}
                  onChange={(e) => setFormData({ ...formData, consumer_key: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="consumerSecret">Consumer Secret {settings?.is_configured ? "(saved)" : "*"}</Label>
                <Input
                  id="consumerSecret"
                  type="password"
                  placeholder={settings?.is_configured ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (leave blank to keep)" : "Enter consumer secret"}
                  value={formData.consumer_secret}
                  onChange={(e) => setFormData({ ...formData, consumer_secret: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="passkey">Passkey</Label>
                <Input
                  id="passkey"
                  type="password"
                  placeholder="Enter passkey"
                  value={formData.passkey}
                  onChange={(e) => setFormData({ ...formData, passkey: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="sandbox"
                  checked={formData.is_sandbox}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
                />
                <Label htmlFor="sandbox">Use Sandbox (Test Mode)</Label>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outline"
                sx={{ flex: 1 }}
                onClick={handleTest}
                disabled={testMutation.isPending || !isConfigured}
              >
                {testMutation.isPending ? (
                  <>
                    <RefreshIcon sx={{  height: '1rem', width: '1rem', mr: 1 ,  animation: 'spin 1s linear infinite'  }} />
                    Testing...
                  </>
                ) : (
                  "Test Connection"
                )}
              </Button>
              <Button
                sx={{ flex: 1 }}
                onClick={handleSave}
                disabled={saveMutation.isPending || !isConfigured}
              >
                {saveMutation.isPending ? (
                  <>
                    <RefreshIcon sx={{  height: '1rem', width: '1rem', mr: 1 ,  animation: 'spin 1s linear infinite'  }} />
                    Saving...
                  </>
                ) : (
                  "Save Configuration"
                )}
              </Button>
            </Box>

            <Box sx={{ borderRadius: '8px', bgcolor: 'action.hover', p: 2, fontSize: '0.875rem' }}>
              <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Features:</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
                <li>Automatic STK Push for payments</li>
                <li>Real-time transaction updates</li>
                <li>Automatic receipt generation</li>
                <li>Invoice status tracking</li>
                <li>Payment reconciliation</li>
              </Box>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
