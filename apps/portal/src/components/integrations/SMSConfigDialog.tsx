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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
      setFormData({
        provider: smsSettings.provider || "africas_talking",
        api_key: smsSettings.api_key || "",
        username: smsSettings.username || "",
        sender_id: smsSettings.sender_id || "",
        account_sid: smsSettings.account_sid || "",
        auth_token: smsSettings.auth_token || "",
        is_enabled: smsSettings.is_enabled ?? false,
        is_sandbox: smsSettings.is_sandbox ?? true,
      });
    }
  }, [smsSettings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }
      await upsertSmsDialogSettings({
        tenant_id: profile.tenant_id,
        provider: formData.provider,
        api_key: formData.api_key.trim() || undefined,
        username: formData.username.trim() || undefined,
        sender_id: formData.sender_id.trim() || undefined,
        account_sid: formData.account_sid.trim() || undefined,
        auth_token: formData.auth_token.trim() || undefined,
        is_enabled: formData.is_enabled,
        is_sandbox: formData.is_sandbox,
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
              <>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="username">Username *</Label>
                  <Input
                    id="username"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="Enter your Africa's Talking username"
                    required
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="api_key">API Key *</Label>
                  <Input
                    id="api_key"
                    type="password"
                    value={formData.api_key}
                    onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                    placeholder="Enter your API key"
                    required
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Get your API key from your Africa's Talking dashboard
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="sender_id">Sender ID (Optional)</Label>
                  <Input
                    id="sender_id"
                    value={formData.sender_id}
                    onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
                    placeholder="e.g., SCHOOL"
                    maxLength={11}
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Short code or alphanumeric sender ID (max 11 characters)
                  </Box>
                </Box>
              </>
            )}

            {formData.provider === "twilio" && (
              <>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="account_sid">Account SID *</Label>
                  <Input
                    id="account_sid"
                    value={formData.account_sid}
                    onChange={(e) => setFormData({ ...formData, account_sid: e.target.value })}
                    placeholder="Enter your Twilio Account SID"
                    required
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Get your Account SID from your Twilio Console
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="auth_token">Auth Token *</Label>
                  <Input
                    id="auth_token"
                    type="password"
                    value={formData.auth_token}
                    onChange={(e) => setFormData({ ...formData, auth_token: e.target.value })}
                    placeholder="Enter your Twilio Auth Token"
                    required
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Get your Auth Token from your Twilio Console
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="sender_id">Phone Number (From) *</Label>
                  <Input
                    id="sender_id"
                    value={formData.sender_id}
                    onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
                    placeholder="+1234567890"
                    required
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Your Twilio phone number in E.164 format (e.g., +1234567890)
                  </Box>
                </Box>
              </>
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
                <CircularProgress sx={{  mr: 1, height: '1rem', width: '1rem' ,  animation: 'spin 1s linear infinite'  }} />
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
              (formData.provider === "africas_talking" && (!formData.username || !formData.api_key)) ||
              (formData.provider === "twilio" && (!formData.account_sid || !formData.auth_token || !formData.sender_id))
            }
          >
            {saveMutation.isPending ? (
              <>
                <CircularProgress sx={{  mr: 1, height: '1rem', width: '1rem' ,  animation: 'spin 1s linear infinite'  }} />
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
