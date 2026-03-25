import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import MailIcon from "@mui/icons-material/Mail";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { fetchEmailSettings as fetchEmailSettingsApi, upsertEmailSettings, testEmailConnection } from "@/lib/api/settings";

interface EmailConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EmailConfigDialog({ open, onOpenChange }: EmailConfigDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isTesting, setIsTesting] = useState(false);

  const [formData, setFormData] = useState({
    provider: "smtp",
    smtp_host: "",
    smtp_port: 587,
    smtp_username: "",
    smtp_password: "",
    from_email: "",
    from_name: "",
    use_tls: true,
    use_ssl: false,
    is_enabled: false,
  });

  // Load existing email settings
  const { data: emailSettings, isLoading } = useQuery({
    queryKey: ["email-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await fetchEmailSettingsApi();
    },
    enabled: open && !!profile?.tenant_id,
  });

  // Update form when settings load
  useEffect(() => {
    if (emailSettings) {
      setFormData({
        provider: emailSettings.provider || "smtp",
        smtp_host: emailSettings.smtp_host || "",
        smtp_port: emailSettings.smtp_port || 587,
        smtp_username: emailSettings.smtp_username || "",
        smtp_password: emailSettings.smtp_password || "",
        from_email: emailSettings.from_email || "",
        from_name: emailSettings.from_name || "",
        use_tls: emailSettings.use_tls ?? true,
        use_ssl: emailSettings.use_ssl ?? false,
        is_enabled: emailSettings.is_enabled ?? false,
      });
    } else if (open) {
      // Reset form when dialog opens and no settings exist
      setFormData({
        provider: "smtp",
        smtp_host: "",
        smtp_port: 587,
        smtp_username: "",
        smtp_password: "",
        from_email: "",
        from_name: "",
        use_tls: true,
        use_ssl: false,
        is_enabled: false,
      });
    }
  }, [emailSettings, open]);

  // Save email settings mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      await upsertEmailSettings({
        tenant_id: profile.tenant_id,
        provider: formData.provider,
        smtp_host: formData.smtp_host.trim() || undefined,
        smtp_port: formData.smtp_port || 587,
        smtp_username: formData.smtp_username.trim() || undefined,
        smtp_password: formData.smtp_password.trim() || undefined,
        from_email: formData.from_email.trim() || undefined,
        from_name: formData.from_name.trim() || undefined,
        use_tls: formData.use_tls,
        use_ssl: formData.use_ssl,
        is_enabled: formData.is_enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email-settings", profile?.tenant_id] });
      toast.success("Email settings saved successfully");
      onOpenChange(false);
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save email settings:", error);
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  // Test email connection
  const handleTestConnection = async () => {
    if (!formData.smtp_host || !formData.smtp_username || !formData.smtp_password || !formData.from_email) {
      toast.error("Please fill in all required fields before testing");
      return;
    }

    setIsTesting(true);
    try {
      const data = await testEmailConnection({
        tenant_id: profile?.tenant_id,
        smtp_host: formData.smtp_host,
        smtp_port: formData.smtp_port,
        smtp_username: formData.smtp_username,
        smtp_password: formData.smtp_password,
        from_email: formData.from_email,
        use_tls: formData.use_tls,
        use_ssl: formData.use_ssl,
      });

      if (data?.success) {
        toast.success(data.message || "Email connection test successful");
      } else {
        toast.error(data?.message || "Email connection test failed");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Connection test failed";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Email connection test error:", error);
      toast.error(`Connection test failed: ${errorMessage}`);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '42rem', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MailIcon sx={{ height: '1.25rem', width: '1.25rem' }} />
            Email Service Configuration
          </DialogTitle>
          <DialogDescription>
            Configure SMTP settings to send email notifications to students, parents, and staff
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <LoadingSpinner />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <InfoIcon sx={{ height: '1rem', width: '1rem' }} />
              <AlertDescription>
                Use a transactional email service like SendGrid, Mailgun, Amazon SES, or Gmail SMTP for best deliverability.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="smtp_host">SMTP Host *</Label>
              <Input
                id="smtp_host"
                value={formData.smtp_host}
                onChange={(e) => setFormData({ ...formData, smtp_host: e.target.value })}
                placeholder="smtp.gmail.com or smtp.sendgrid.net"
                required
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="smtp_port">SMTP Port *</Label>
                <Input
                  id="smtp_port"
                  type="number"
                  value={formData.smtp_port}
                  onChange={(e) => setFormData({ ...formData, smtp_port: parseInt(e.target.value) || 587 })}
                  placeholder="587"
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="from_email">From Email *</Label>
                <Input
                  id="from_email"
                  type="email"
                  value={formData.from_email}
                  onChange={(e) => setFormData({ ...formData, from_email: e.target.value })}
                  placeholder="noreply@school.com"
                  required
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="smtp_username">SMTP Username *</Label>
              <Input
                id="smtp_username"
                value={formData.smtp_username}
                onChange={(e) => setFormData({ ...formData, smtp_username: e.target.value })}
                placeholder="your-email@example.com or API key"
                required
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="smtp_password">SMTP Password *</Label>
              <Input
                id="smtp_password"
                type="password"
                value={formData.smtp_password}
                onChange={(e) => setFormData({ ...formData, smtp_password: e.target.value })}
                placeholder="Enter SMTP password or API key"
                required
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="from_name">From Name</Label>
              <Input
                id="from_name"
                value={formData.from_name}
                onChange={(e) => setFormData({ ...formData, from_name: e.target.value })}
                placeholder="School Name"
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="use_tls"
                  checked={formData.use_tls}
                  onCheckedChange={(checked) => setFormData({ ...formData, use_tls: checked, use_ssl: checked ? formData.use_ssl : false })}
                />
                <Label htmlFor="use_tls">Use TLS (Recommended)</Label>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="use_ssl"
                  checked={formData.use_ssl}
                  onCheckedChange={(checked) => setFormData({ ...formData, use_ssl: checked, use_tls: checked ? false : formData.use_tls })}
                />
                <Label htmlFor="use_ssl">Use SSL</Label>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Switch
                id="is_enabled"
                checked={formData.is_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, is_enabled: checked })}
              />
              <Label htmlFor="is_enabled">Enable Email Service</Label>
            </Box>
          </Box>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="outline"
            onClick={handleTestConnection}
            disabled={isTesting || !formData.smtp_host || !formData.smtp_username || !formData.smtp_password || !formData.from_email}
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
            disabled={saveMutation.isPending || !formData.smtp_host || !formData.smtp_username || !formData.smtp_password || !formData.from_email}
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
