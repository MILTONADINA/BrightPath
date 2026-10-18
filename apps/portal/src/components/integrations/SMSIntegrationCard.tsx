import { useState, useEffect } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getExternalLink } from "@/lib/external-links";
import { smsConfigSchema } from "@/lib/integration-validation";
import { fetchSmsSettings, upsertSmsSettings, UpsertSmsSettingsPayload } from "@/lib/api/settings";
import { z } from 'zod';

export function SMSIntegrationCard() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    api_key: "",
    sender_id: "",
    is_sandbox: true,
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ["sms-settings"],
    queryFn: fetchSmsSettings,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        api_key: "",
        sender_id: settings.sender_id || "",
        // R71: is_sandbox (test-mode) and is_active (enabled) are ORTHOGONAL —
        // do NOT bind sandbox to !is_active. Enable/disable is the top Switch
        // (handleToggle); sandbox is a client-only test flag (never persisted).
        is_sandbox: false,
      });
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: { api_key?: string; sender_id: string; is_active: boolean }) => {
      const payload: UpsertSmsSettingsPayload = {
        provider: "africas_talking",
        ...(data.api_key && { api_key: data.api_key }),
        sender_id: data.sender_id,
        is_active: data.is_active,
      };
      return upsertSmsSettings(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sms-settings"] });
      toast.success("SMS settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = (enabled: boolean) => {
    saveMutation.mutate({
      api_key: formData.api_key || undefined,
      sender_id: formData.sender_id,
      is_active: enabled
    });
  };

  const handleSave = () => {
    try {
      if (formData.api_key) {
        smsConfigSchema.parse({
          username: "placeholder",
          api_key: formData.api_key,
          sender_id: formData.sender_id,
          is_sandbox: formData.is_sandbox,
        });
      }
      // R71: saving credentials must NOT flip the enabled state off just because
      // the (client-only, default-ON) sandbox toggle is set. Preserve the current
      // is_active — a first-time config saves disabled; the admin enables it via
      // the top Switch. Binding is_active to !is_sandbox silently never-sent SMS.
      saveMutation.mutate({
        api_key: formData.api_key || undefined,
        sender_id: formData.sender_id,
        is_active: settings?.is_active ?? false,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.issues[0]?.message ?? "Invalid configuration");
      } else {
        toast.error("Invalid configuration");
      }
    }
  };

  // Saved-configuration state comes from the backend safe-view `is_configured`
  // flag (the API key secret is never returned); a freshly entered key also counts.
  const isConfigured = !!(settings?.sender_id && (settings?.is_configured || formData.api_key));

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ height: '3rem', width: '3rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light', opacity: 0.9 }}>
              <ChatIcon sx={{ height: '1.5rem', width: '1.5rem', color: 'primary.main' }} />
            </Box>
            <Box>
              <CardTitle>SMS Integration</CardTitle>
              <CardDescription>
                Send SMS notifications to parents and staff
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
            <Switch
              checked={settings?.is_active ?? false}
              onCheckedChange={(e) => handleToggle(e)}
              disabled={!isConfigured || saveMutation.isPending}
            />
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
                Configure your Africa's Talking SMS credentials. Get them from{" "}
                <Box component="a"
                  href={getExternalLink('africastalking', 'dashboard')}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textDecoration: 'underline' }}
                >
                  Africa's Talking Dashboard
                </Box>.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="apiKey">API Key {settings?.is_configured ? "(saved)" : "*"}</Label>
                <Input
                  id="apiKey"
                  type="password"
                  placeholder={settings?.is_configured ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (leave blank to keep)" : "Enter your API key"}
                  value={formData.api_key}
                  onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="senderId">Sender ID *</Label>
                <Input
                  id="senderId"
                  placeholder="e.g., MYSCHOOL"
                  value={formData.sender_id}
                  onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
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

            <Button
              sx={{ width: '100%' }}
              onClick={handleSave}
              disabled={saveMutation.isPending || !formData.sender_id}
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

            <Box sx={{ borderRadius: '8px', bgcolor: 'action.hover', p: 2, fontSize: '0.875rem' }}>
              <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Features:</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
                <li>Bulk SMS sending</li>
                <li>Real-time delivery reports</li>
                <li>Automatic notifications</li>
                <li>Parent &amp; staff messaging</li>
                <li>Payment confirmations</li>
              </Box>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
