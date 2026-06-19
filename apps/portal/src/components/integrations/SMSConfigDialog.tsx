import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import Box from "@mui/material/Box";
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
import { Label } from "@/components/ui/label";
import { AfricasTalkingFields, TwilioFields } from "./SMSProviderFields";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { fetchSmsDialogSettings, upsertSmsDialogSettings, testSmsConnection } from "@/lib/api/settings";

interface SMSConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SMSConfigDialog({ open, onOpenChange }: SMSConfigDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isTesting, setIsTesting] = useState(false);

  const [formData, setFormData] = useState({
    provider: "africas_talking",
    api_key: "",
    username: "",
    sender_id: "",
    account_sid: "",
    auth_token: "",
    is_enabled: false,
    is_sandbox: true,
  });

  const { data: smsSettings, isLoading } = useQuery({
    queryKey: ["sms-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await fetchSmsDialogSettings();
    },
    enabled: open && !!profile?.tenant_id,
  });

  useEffect(() => {
    if (smsSettings) {
      // Backend safe-view (R11-10) returns only non-secret fields + is_configured.
      // Secrets (api_key/auth_token) are never returned: leave them blank
      // (preserve-on-empty on save). Enablement maps from is_active.
      setFormData({
        provider: smsSettings.provider || "africas_talking",
        api_key: "",
        username: "",
        sender_id: smsSettings.sender_id || "",
        account_sid: "",
        auth_token: "",
        is_enabled: smsSettings.is_active ?? false,
        is_sandbox: smsSettings.is_sandbox ?? true,
      });
    }
  }, [smsSettings]);

  // When already configured, secrets are preserve-on-empty: the Save/Test guards
  // must not require re-entering them.
  const isConfigured = smsSettings?.is_configured ?? false;

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }
      // UpsertSmsSettingsDto whitelists ONLY provider/api_key/sender_id/
      // is_active/daily_limit (forbidNonWhitelisted rejects anything else).
      // Send the minimal Africa's Talking payload; is_enabled maps to is_active.
      // tenant_id is derived from the JWT. username/account_sid/auth_token/
      // is_sandbox have no backing DTO column and are dropped (see followup re
      // the Twilio gap).
      await upsertSmsDialogSettings({
        provider: formData.provider,
        api_key: formData.api_key.trim() || undefined,
        sender_id: formData.sender_id.trim() || undefined,
        is_active: formData.is_enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sms-settings"] });
      queryClient.invalidateQueries({ queryKey: ["sms-config"] });
      toast.success("SMS settings saved successfully");
      onOpenChange(false);
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save SMS settings:", error);
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleTestConnection = async () => {
    if (formData.provider === "africas_talking" && (!formData.api_key || !formData.username)) {
      toast.error("Please fill in API key and username to test connection");
      return;
    }
    if (formData.provider === "twilio" && (!formData.account_sid || !formData.auth_token || !formData.sender_id)) {
      toast.error("Please fill in Account SID, Auth Token, and Phone Number to test connection");
      return;
    }

    setIsTesting(true);
    try {
      const data = await testSmsConnection({
        provider: formData.provider,
        api_key: formData.api_key,
        username: formData.username,
        sender_id: formData.sender_id,
        account_sid: formData.account_sid,
        auth_token: formData.auth_token,
        is_sandbox: formData.is_sandbox,
      });
      if (data?.success) {
        toast.success("SMS connection test successful!");
      } else {
        toast.error(`Connection test failed: ${data?.error || "Unknown error"}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Connection test failed";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("SMS connection test error:", error);
      toast.error(`Connection test failed: ${errorMessage}`);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '600px' }}>
        <DialogHeader>
          <DialogTitle>SMS Gateway Configuration</DialogTitle>
          <DialogDescription>
            Configure your SMS provider to send notifications via SMS. Currently supports Africa's Talking.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <LoadingSpinner />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="provider">SMS Provider</Label>
              <Select
                value={formData.provider}
                onValueChange={(value) => setFormData({ ...formData, provider: value })}
              >
                <SelectTrigger id="provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="africas_talking">Africa's Talking</SelectItem>
                  <SelectItem value="twilio">Twilio</SelectItem>
                </SelectContent>
              </Select>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {formData.provider === "africas_talking"
                  ? "Africa's Talking is optimized for African markets with competitive rates."
                  : "Twilio provides global SMS delivery with reliable infrastructure."}
              </Box>
            </Box>

            {formData.provider === "africas_talking" && (
              <AfricasTalkingFields formData={formData} setFormData={setFormData} />
            )}

            {formData.provider === "twilio" && (
              <TwilioFields formData={formData} setFormData={setFormData} />
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Label>Sandbox Mode</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Use test credentials for development</Box>
              </Box>
              <Switch
                checked={formData.is_sandbox}
                onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Label>Enable SMS</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable SMS sending for this tenant</Box>
              </Box>
              <Switch
                checked={formData.is_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, is_enabled: checked })}
              />
            </Box>

            {formData.is_enabled && (
              <Alert>
                <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
                <AlertDescription>
                  SMS is enabled. Make sure to test the connection before using in production.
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
              disabled={
                isTesting ||
                (formData.provider === "africas_talking" && (!formData.api_key || !formData.username)) ||
                (formData.provider === "twilio" && (!formData.account_sid || !formData.auth_token || !formData.sender_id))
              }
          >
            {isTesting ? (
              <>
                <CircularProgress sx={{ mr: 1, height: '1rem', width: '1rem' }} />
                Testing...
              </>
            ) : (
              <>
                <CheckCircleIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
                Test Connection
              </>
            )}
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={
              saveMutation.isPending ||
              (!isConfigured &&
                ((formData.provider === "africas_talking" && (!formData.username || !formData.api_key)) ||
                  (formData.provider === "twilio" && (!formData.account_sid || !formData.auth_token || !formData.sender_id))))
            }
          >
            {saveMutation.isPending ? (
              <>
                <CircularProgress sx={{ mr: 1, height: '1rem', width: '1rem' }} />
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
