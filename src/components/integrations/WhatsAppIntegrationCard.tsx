import { useState, useEffect } from "react";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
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

  // Fetch existing settings via backend API
  const { data: settings, isLoading } = useQuery({
    queryKey: ["whatsapp-settings"],
    queryFn: fetchWhatsappSettings,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        phone_number_id: settings.phone_number_id || "",
        business_account_id: settings.business_account_id || "",
        api_key: "", // Don't populate encrypted key
        is_active: settings.is_active ?? false,
      });
    }
  }, [settings]);

  // Save settings mutation via backend API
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["whatsapp-settings"] });
      toast.success("WhatsApp settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = async (enabled: boolean) => {
    await saveMutation.mutateAsync({ ...formData, is_active: enabled });
  };

  const handleSave = () => {
    try {
      whatsappConfigSchema.parse({
        phone_number_id: formData.phone_number_id,
        access_token: formData.api_key || "placeholder", // Validation expects this
        business_account_id: formData.business_account_id,
        webhook_verify_token: "",
        is_sandbox: !formData.is_active,
      });
      saveMutation.mutate(formData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error("Invalid configuration");
      }
    }
  };

  const isConfigured = (formData.phone_number_id || settings?.phone_number_id) && 
    (formData.api_key || settings?.api_key_encrypted);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-success/10 flex items-center justify-center">
              <ChatBubbleIcon className="h-6 w-6 text-success" />
            </div>
            <div>
              <CardTitle>WhatsApp Integration</CardTitle>
              <CardDescription>
                Send WhatsApp messages to parents and staff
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
              checked={settings?.is_active ?? false}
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
                Configure your WhatsApp Business API credentials. Get them from{" "}
                <a
                  href={getExternalLink('whatsapp', 'business')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  WhatsApp Business Manager
                </a>.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phoneNumberId">Phone Number ID *</Label>
                <Input
                  id="phoneNumberId"
                  placeholder="Enter WhatsApp phone number ID"
                  value={formData.phone_number_id}
                  onChange={(e) => setFormData({ ...formData, phone_number_id: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="businessAccountId">Business Account ID</Label>
                <Input
                  id="businessAccountId"
                  placeholder="Enter business account ID (optional)"
                  value={formData.business_account_id}
                  onChange={(e) => setFormData({ ...formData, business_account_id: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="accessToken">Access Token {settings?.api_key_encrypted ? "(saved)" : "*"}</Label>
                <Input
                  id="accessToken"
                  type="password"
                  placeholder={settings?.api_key_encrypted ? "••••••••" : "Enter access token"}
                  value={formData.api_key}
                  onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                />
              </div>
            </div>

            <Button
              className="w-full"
              onClick={handleSave}
              disabled={saveMutation.isPending || !formData.phone_number_id}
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

            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium mb-2">Features:</p>
              <ul className="space-y-1 text-muted-foreground">
                <li>• Rich media messages (images, documents)</li>
                <li>• Real-time delivery status</li>
                <li>• Two-way conversations</li>
                <li>• Automated notifications</li>
                <li>• Template messages</li>
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
