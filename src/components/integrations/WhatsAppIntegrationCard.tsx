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
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getExternalLink } from "@/lib/external-links";
import { whatsappConfigSchema } from "@/lib/integration-validation";
import { z } from 'zod';

export function WhatsAppIntegrationCard() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    phone_number_id: "",
    business_account_id: "",
    access_token: "",
    webhook_verify_token: "",
    is_sandbox: true,
  });

  // Fetch existing settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["whatsapp-settings", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("whatsapp_settings")
        .select(`
          id,
          tenant_id,
          provider,
          phone_number_id,
          business_account_id,
          access_token,
          webhook_verify_token,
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
        phone_number_id: settings.phone_number_id || "",
        business_account_id: settings.business_account_id || "",
        access_token: settings.access_token || "",
        webhook_verify_token: settings.webhook_verify_token || "",
        is_sandbox: settings.is_sandbox ?? true,
      });
    }
  }, [settings]);

  // Save settings mutation
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { is_enabled: boolean }) => {
      const payload = {
        tenant_id: profile?.tenant_id,
        provider: "whatsapp_business",
        ...data,
      };

      if (settings?.id) {
        const { error } = await supabase
          .from("whatsapp_settings")
          .update(payload)
          .eq("id", settings.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("whatsapp_settings")
          .insert(payload);
        if (error) throw error;
      }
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
    await saveMutation.mutateAsync({ ...formData, is_enabled: enabled });
  };

  const handleSave = () => {
    try {
      whatsappConfigSchema.parse(formData);
      saveMutation.mutate({ ...formData, is_enabled: settings?.is_enabled ?? false });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error("Invalid configuration");
      }
    }
  };

  const isConfigured = formData.phone_number_id && formData.access_token;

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
                <Label htmlFor="accessToken">Access Token *</Label>
                <Input
                  id="accessToken"
                  type="password"
                  placeholder="Enter access token"
                  value={formData.access_token}
                  onChange={(e) => setFormData({ ...formData, access_token: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="webhookToken">Webhook Verify Token</Label>
                <Input
                  id="webhookToken"
                  type="password"
                  placeholder="Enter webhook verify token (optional)"
                  value={formData.webhook_verify_token}
                  onChange={(e) => setFormData({ ...formData, webhook_verify_token: e.target.value })}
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

            <Button
              className="w-full"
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
