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
    is_enabled: false,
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
        is_enabled: whatsappSettings.is_active ?? false,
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
      // is_active (mirror SMSConfigDialog). Webhook verification and provider
      // environment are deployment-owned and therefore are not editable here.
      await upsertWhatsappDialogSettings({
        phone_number_id: formData.phone_number_id.trim() || undefined,
        business_account_id: formData.business_account_id.trim() || undefined,
        api_key: formData.access_token.trim() || undefined,
        is_active: formData.is_enabled,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["whatsapp-settings"] });
      void queryClient.invalidateQueries({ queryKey: ["whatsapp-config"] });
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
                  <Box component="li">Create a Meta Business account</Box>
                  <Box component="li">Set up a WhatsApp Business App</Box>
                  <Box component="li">Get your Phone Number ID, Business Account ID, and Access Token</Box>
                </Box>
                {/* O-55-6: provider callbacks enter NestJS only once a profile admits
                    them; the Edge whatsapp-webhook is never deployed, so no URL is shown. */}
                <Box component="p" sx={{ mt: 1, fontSize: '0.875rem' }}>
                  Inbound WhatsApp messages and delivery statuses are not enabled, so no callback URL is issued.
                  Leave the webhook in Meta Business Manager unset.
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

            <Alert>
              <AlertDescription>
                Webhook verification tokens and the provider environment are
                deployment-managed. Change them through the secure deployment
                configuration; saving this tenant form does not alter them.
              </AlertDescription>
            </Alert>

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
                  WhatsApp is enabled. Test the connection before relying on it.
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
            onClick={() => { void handleTestConnection(); }}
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
