import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { fetchWhatsappDialogSettings, upsertWhatsappDialogSettings, testWhatsappConnection } from "@/lib/api/settings";
import { Box } from "@mui/material";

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
  const { data: whatsappSettings, isLoading, error, refetch } = useQuery({
    queryKey: ["whatsapp-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await fetchWhatsappDialogSettings();
    },
    enabled: open && !!profile?.tenant_id,
  });

  // Safe-view (R11-10): tokens never returned; blank-on-edit (preserve-on-empty), is_active enables.
  const isConfigured = whatsappSettings?.is_configured ?? false;
  useEffect(() => {
    if (whatsappSettings) {
      setFormData({
        phone_number_id: whatsappSettings.phone_number_id || "",
        business_account_id: whatsappSettings.business_account_id || "",
        access_token: "",
        webhook_verify_token: "",
        is_enabled: whatsappSettings.is_active ?? false,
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

      // DTO whitelist: provider/api_key/phone_number_id/business_account_id/
      // is_active (mirror SMSConfigDialog). access_token→api_key,
      // is_enabled→is_active; tenant_id/webhook_verify_token/is_sandbox dropped.
      await upsertWhatsappDialogSettings({
        phone_number_id: formData.phone_number_id.trim() || undefined,
        business_account_id: formData.business_account_id.trim() || undefined,
        api_key: formData.access_token.trim() || undefined,
        is_active: formData.is_enabled,
      });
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
      const data = await testWhatsappConnection({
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

  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
  const webhookUrl = `${SUPABASE_URL.replace('/rest/v1', '')}/functions/v1/whatsapp-webhook`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '600px' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>WhatsApp Business Configuration</DialogTitle>
          <DialogDescription>
            Configure your WhatsApp Business API to send messages via WhatsApp. You'll need a Meta Business account.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <LoadingSpinner />
          </Box>
        ) : error ? (
          // A read outage must not expose blank fields as persisted settings
          // that the user can accidentally save over (INV-TRUTH-001).
          <ErrorState error={error} retry={() => void refetch()} />
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                <Box component="p" sx={{ mb: 1 }}>
                  To get started with WhatsApp Business API, you need to:
                </Box>
                <Box component="ol" sx={{ listStyleType: 'decimal', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem', pl: 0 }}>
                  <li>Create a Meta Business account</li>
                  <li>Set up a WhatsApp Business App</li>
                  <li>Get your Phone Number ID, Business Account ID, and Access Token</li>
                  <li>Configure webhook URL: <Box component="code" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', px: 0.5, py: 0.25, borderRadius: 1 }}>{webhookUrl}</Box></li>
                </Box>
                <Box
                  component="a"
                  href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ color: 'primary.main', fontSize: '0.875rem', mt: 1, display: 'inline-flex', alignItems: 'center', gap: 0.5, '&:hover': { textDecoration: 'underline' } }}
                >
                  View Meta Documentation <OpenInNewIcon sx={{ height: 12, width: 12 }} />
                </Box>
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="business_account_id">Business Account ID</Label>
              <Input
                id="business_account_id"
                value={formData.business_account_id}
                onChange={(e) => setFormData({ ...formData, business_account_id: e.target.value })}
                placeholder="Enter your WhatsApp Business Account ID"
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Found in your Meta Business Manager dashboard
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone_number_id">Phone Number ID *</Label>
              <Input
                id="phone_number_id"
                value={formData.phone_number_id}
                onChange={(e) => setFormData({ ...formData, phone_number_id: e.target.value })}
                placeholder="Enter your WhatsApp Phone Number ID"
                required
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                The WhatsApp Business Phone Number ID from Meta
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="access_token">Access Token {isConfigured ? "(saved)" : "*"}</Label>
              <Input
                id="access_token"
                type="password"
                value={formData.access_token}
                onChange={(e) => setFormData({ ...formData, access_token: e.target.value })}
                placeholder={isConfigured ? "•••••••• (leave blank to keep)" : "Enter your WhatsApp Access Token"}
                required={!isConfigured}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Temporary or permanent access token from Meta Business Manager
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="webhook_verify_token">Webhook Verify Token</Label>
              <Input
                id="webhook_verify_token"
                value={formData.webhook_verify_token}
                onChange={(e) => setFormData({ ...formData, webhook_verify_token: e.target.value })}
                placeholder="Enter webhook verify token (optional)"
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Token used to verify webhook requests from Meta
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Sandbox Mode</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Use test credentials for development</Box>
              </Box>
              <Switch
                checked={formData.is_sandbox}
                onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Enable WhatsApp</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable WhatsApp messaging for this tenant</Box>
              </Box>
              <Switch
                checked={formData.is_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, is_enabled: checked })}
              />
            </Box>

            {formData.is_enabled && (
              <Alert>
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  WhatsApp is enabled. Make sure to configure the webhook URL in Meta Business Manager and test the connection.
                </AlertDescription>
              </Alert>
            )}
          </Box>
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
                <CircularProgress size={16} sx={{ mr: 1 }} />
                Testing...
              </>
            ) : (
              <>
                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Test Connection
              </>
            )}
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || !formData.phone_number_id || (!isConfigured && !formData.access_token)}
          >
            {saveMutation.isPending ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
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
