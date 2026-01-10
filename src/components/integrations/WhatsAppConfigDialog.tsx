import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";

interface WhatsAppConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WhatsAppConfigDialog({ open, onOpenChange }: WhatsAppConfigDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isTesting, setIsTesting] = useState(false);

  const [formData, setFormData] = useState({
    phone_number_id: "",
    business_account_id: "",
    access_token: "",
    webhook_verify_token: "",
    is_enabled: false,
    is_sandbox: true,
  });

  // Load existing WhatsApp settings
  const { data: whatsappSettings, isLoading } = useQuery({
    queryKey: ["whatsapp-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("whatsapp_settings")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: open && !!profile?.tenant_id,
  });

  // Update form when settings load
  useEffect(() => {
    if (whatsappSettings) {
      setFormData({
        phone_number_id: whatsappSettings.phone_number_id || "",
        business_account_id: whatsappSettings.business_account_id || "",
        access_token: whatsappSettings.access_token || "",
        webhook_verify_token: whatsappSettings.webhook_verify_token || "",
        is_enabled: whatsappSettings.is_enabled ?? false,
        is_sandbox: whatsappSettings.is_sandbox ?? true,
      });
    }
  }, [whatsappSettings]);

  // Save WhatsApp settings mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      const { error } = await supabase
        .from("whatsapp_settings")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            provider: "whatsapp_business",
            phone_number_id: formData.phone_number_id.trim() || null,
            business_account_id: formData.business_account_id.trim() || null,
            access_token: formData.access_token.trim() || null,
            webhook_verify_token: formData.webhook_verify_token.trim() || null,
            is_enabled: formData.is_enabled,
            is_sandbox: formData.is_sandbox,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["whatsapp-settings"] });
      queryClient.invalidateQueries({ queryKey: ["whatsapp-config"] });
      toast.success("WhatsApp settings saved successfully");
      onOpenChange(false);
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save WhatsApp settings:", error);
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  // Test WhatsApp connection
  const handleTestConnection = async () => {
    if (!formData.access_token || !formData.phone_number_id) {
      toast.error("Please fill in Access Token and Phone Number ID to test connection");
      return;
    }

    setIsTesting(true);
    try {
      const data = await invokeEdgeFunction<{ success: boolean; error?: string }>("test-whatsapp-connection", {
        phone_number_id: formData.phone_number_id,
        access_token: formData.access_token,
        is_sandbox: formData.is_sandbox,
      });

      if (data?.success) {
        toast.success("WhatsApp connection test successful!");
      } else {
        toast.error(`Connection test failed: ${data?.error || "Unknown error"}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Connection test failed";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("WhatsApp connection test error:", error);
      toast.error(`Connection test failed: ${errorMessage}`);
    } finally {
      setIsTesting(false);
    }
  };

  const SUPABASE_URL = (typeof Deno !== "undefined" && Deno.env?.get("SUPABASE_URL")) || import.meta.env.VITE_SUPABASE_URL || "";
  const webhookUrl = `${SUPABASE_URL.replace('/rest/v1', '')}/functions/v1/whatsapp-webhook`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>WhatsApp Business Configuration</DialogTitle>
          <DialogDescription>
            Configure your WhatsApp Business API to send messages via WhatsApp. You'll need a Meta Business account.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                <p className="mb-2">
                  To get started with WhatsApp Business API, you need to:
                </p>
                <ol className="list-decimal list-inside space-y-1 text-sm">
                  <li>Create a Meta Business account</li>
                  <li>Set up a WhatsApp Business App</li>
                  <li>Get your Phone Number ID, Business Account ID, and Access Token</li>
                  <li>Configure webhook URL: <code className="text-xs bg-muted px-1 py-0.5 rounded">{webhookUrl}</code></li>
                </ol>
                <a
                  href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline text-sm mt-2 inline-flex items-center gap-1"
                >
                  View Meta Documentation <OpenInNewIcon className="h-3 w-3" />
                </a>
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="business_account_id">Business Account ID</Label>
              <Input
                id="business_account_id"
                value={formData.business_account_id}
                onChange={(e) => setFormData({ ...formData, business_account_id: e.target.value })}
                placeholder="Enter your WhatsApp Business Account ID"
              />
              <p className="text-xs text-muted-foreground">
                Found in your Meta Business Manager dashboard
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone_number_id">Phone Number ID *</Label>
              <Input
                id="phone_number_id"
                value={formData.phone_number_id}
                onChange={(e) => setFormData({ ...formData, phone_number_id: e.target.value })}
                placeholder="Enter your WhatsApp Phone Number ID"
                required
              />
              <p className="text-xs text-muted-foreground">
                The WhatsApp Business Phone Number ID from Meta
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="access_token">Access Token *</Label>
              <Input
                id="access_token"
                type="password"
                value={formData.access_token}
                onChange={(e) => setFormData({ ...formData, access_token: e.target.value })}
                placeholder="Enter your WhatsApp Access Token"
                required
              />
              <p className="text-xs text-muted-foreground">
                Temporary or permanent access token from Meta Business Manager
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="webhook_verify_token">Webhook Verify Token</Label>
              <Input
                id="webhook_verify_token"
                value={formData.webhook_verify_token}
                onChange={(e) => setFormData({ ...formData, webhook_verify_token: e.target.value })}
                placeholder="Enter webhook verify token (optional)"
              />
              <p className="text-xs text-muted-foreground">
                Token used to verify webhook requests from Meta
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Sandbox Mode</Label>
                <p className="text-sm text-muted-foreground">Use test credentials for development</p>
              </div>
              <Switch
                checked={formData.is_sandbox}
                onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable WhatsApp</Label>
                <p className="text-sm text-muted-foreground">Enable WhatsApp messaging for this tenant</p>
              </div>
              <Switch
                checked={formData.is_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, is_enabled: checked })}
              />
            </div>

            {formData.is_enabled && (
              <Alert>
                <ErrorIcon className="h-4 w-4" />
                <AlertDescription>
                  WhatsApp is enabled. Make sure to configure the webhook URL in Meta Business Manager and test the connection.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="outline"
            onClick={handleTestConnection}
            disabled={isTesting || !formData.access_token || !formData.phone_number_id}
          >
            {isTesting ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <CheckCircleIcon className="mr-2 h-4 w-4" />
                Test Connection
              </>
            )}
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || !formData.phone_number_id || !formData.access_token}
          >
            {saveMutation.isPending ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Configuration"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

