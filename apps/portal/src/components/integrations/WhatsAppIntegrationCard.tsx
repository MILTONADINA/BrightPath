import { useState, useEffect } from "react";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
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
import { whatsappConfigSchema } from "@/lib/integration-validation";
import {
  fetchWhatsappSettings,
  upsertWhatsappSettings,
  UpsertWhatsappSettingsPayload,
} from "@/lib/api/settings";
import { z } from 'zod';

export function WhatsAppIntegrationCard() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    phone_number_id: "",
    business_account_id: "",
    api_key: "",
    is_active: false,
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ["whatsapp-settings"],
    queryFn: fetchWhatsappSettings,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        phone_number_id: settings.phone_number_id || "",
        business_account_id: settings.business_account_id || "",
        api_key: "",
        is_active: settings.is_active ?? false,
      });
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const payload: UpsertWhatsappSettingsPayload = {
        provider: "meta",
        ...(data.api_key && { api_key: data.api_key }),
        phone_number_id: data.phone_number_id || undefined,
        business_account_id: data.business_account_id || undefined,
        is_active: data.is_active,
      };
      return upsertWhatsappSettings(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["whatsapp-settings"] });
      toast.success("WhatsApp settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = (enabled: boolean) => {
    saveMutation.mutate({ ...formData, is_active: enabled });
  };

  const handleSave = () => {
    try {
      // Preserve-on-empty: when already configured, a blank access token keeps the
      // stored secret, so validate the token only if the user re-entered one.
      const schema =
        settings?.is_configured && !formData.api_key
          ? whatsappConfigSchema.omit({ access_token: true })
          : whatsappConfigSchema;
      schema.parse({
        phone_number_id: formData.phone_number_id,
        access_token: formData.api_key || "placeholder",
        business_account_id: formData.business_account_id,
        webhook_verify_token: "",
        is_sandbox: !formData.is_active,
      });
      saveMutation.mutate(formData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.issues[0]?.message ?? "Invalid configuration");
      } else {
        toast.error("Invalid configuration");
      }
    }
  };

  // Saved-configuration state comes from the backend safe-view `is_configured`
  // flag (the access-token secret is never returned); a freshly entered token also counts.
  const isConfigured = !!((formData.phone_number_id || settings?.phone_number_id) &&
    (formData.api_key || settings?.is_configured));

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ height: '3rem', width: '3rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'success.light', opacity: 0.9 }}>
              <ChatBubbleIcon sx={{ height: '1.5rem', width: '1.5rem', color: 'success.main' }} />
            </Box>
            <Box>
              <CardTitle>WhatsApp Integration</CardTitle>
              <CardDescription>
                Send WhatsApp messages to parents and staff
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
                Configure your WhatsApp Business API credentials. Get them from{" "}
                <Box component="a"
                  href={getExternalLink('whatsapp', 'business')}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textDecoration: 'underline' }}
                >
                  WhatsApp Business Manager
                </Box>.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phoneNumberId">Phone Number ID *</Label>
                <Input
                  id="phoneNumberId"
                  placeholder="Enter WhatsApp phone number ID"
                  value={formData.phone_number_id}
                  onChange={(e) => setFormData({ ...formData, phone_number_id: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="businessAccountId">Business Account ID</Label>
                <Input
                  id="businessAccountId"
                  placeholder="Enter business account ID (optional)"
                  value={formData.business_account_id}
                  onChange={(e) => setFormData({ ...formData, business_account_id: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="accessToken">Access Token {settings?.is_configured ? "(saved)" : "*"}</Label>
                <Input
                  id="accessToken"
                  type="password"
                  placeholder={settings?.is_configured ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (leave blank to keep)" : "Enter access token"}
                  value={formData.api_key}
                  onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                />
              </Box>
            </Box>

            <Button
              sx={{ width: '100%' }}
              onClick={handleSave}
              disabled={saveMutation.isPending || !formData.phone_number_id}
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
                <li>Rich media messages (images, documents)</li>
                <li>Real-time delivery status</li>
                <li>Two-way conversations</li>
                <li>Automated notifications</li>
                <li>Template messages</li>
              </Box>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
