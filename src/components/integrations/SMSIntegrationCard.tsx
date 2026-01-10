import { useState, useEffect } from "react";
import ChatIcon from "@mui/icons-material/Chat";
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
import { smsConfigSchema } from "@/lib/integration-validation";
import {
  fetchSmsSettings,
  upsertSmsSettings,
  SmsSettings,
  UpsertSmsSettingsPayload,
} from "@/lib/api/settings";
import { z } from 'zod';

export function SMSIntegrationCard() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    api_key: "",
    sender_id: "",
    is_sandbox: true,
  });

  // Fetch existing settings via backend API
  const { data: settings, isLoading } = useQuery({
    queryKey: ["sms-settings"],
    queryFn: fetchSmsSettings,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        api_key: "", // Don't populate encrypted key
        sender_id: settings.sender_id || "",
        is_sandbox: !settings.is_active, // inverse for sandbox mode
      });
    }
  }, [settings]);

  // Save settings mutation via backend API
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sms-settings"] });
      toast.success("SMS settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = async (enabled: boolean) => {
    await saveMutation.mutateAsync({ 
      api_key: formData.api_key || undefined,
      sender_id: formData.sender_id,
      is_active: enabled
    });
  };

  const handleSave = () => {
    try {
      // Validate with Zod schema if api_key is provided
      if (formData.api_key) {
        smsConfigSchema.parse({
          username: "placeholder", // Backend uses provider-based auth
          api_key: formData.api_key,
          sender_id: formData.sender_id,
          is_sandbox: formData.is_sandbox,
        });
      }
      saveMutation.mutate({ 
        api_key: formData.api_key || undefined,
        sender_id: formData.sender_id,
        is_active: !formData.is_sandbox
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error("Invalid configuration");
      }
    }
  };

  const isConfigured = settings?.sender_id && (settings?.api_key_encrypted || formData.api_key);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <ChatIcon className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>SMS Integration</CardTitle>
              <CardDescription>
                Send SMS notifications to parents and staff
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
                Configure your Africa's Talking SMS credentials. Get them from{" "}
                <a
                  href={getExternalLink('africastalking', 'dashboard')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Africa's Talking Dashboard
                </a>.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apiKey">API Key {settings?.api_key_encrypted ? "(saved)" : "*"}</Label>
                <Input
                  id="apiKey"
                  type="password"
                  placeholder={settings?.api_key_encrypted ? "••••••••" : "Enter your API key"}
                  value={formData.api_key}
                  onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="senderId">Sender ID *</Label>
                <Input
                  id="senderId"
                  placeholder="e.g., MYSCHOOL"
                  value={formData.sender_id}
                  onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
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
              disabled={saveMutation.isPending || !formData.sender_id}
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
                <li>• Bulk SMS sending</li>
                <li>• Real-time delivery reports</li>
                <li>• Automatic notifications</li>
                <li>• Parent & staff messaging</li>
                <li>• Payment confirmations</li>
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
