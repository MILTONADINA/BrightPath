import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import MailIcon from "@mui/icons-material/Mail";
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

      const { data, error } = await supabase
        .from("email_settings")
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

      const { error } = await supabase
        .from("email_settings")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            provider: formData.provider,
            smtp_host: formData.smtp_host.trim() || null,
            smtp_port: formData.smtp_port || 587,
            smtp_username: formData.smtp_username.trim() || null,
            smtp_password: formData.smtp_password.trim() || null,
            from_email: formData.from_email.trim() || null,
            from_name: formData.from_name.trim() || null,
            use_tls: formData.use_tls,
            use_ssl: formData.use_ssl,
            is_enabled: formData.is_enabled,
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;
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
      const data = await invokeEdgeFunction<{ success: boolean; message?: string }>("test-email-connection", {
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MailIcon className="h-5 w-5" />
            Email Service Configuration
          </DialogTitle>
          <DialogDescription>
            Configure SMTP settings to send email notifications to students, parents, and staff
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <div className="space-y-4">
            <Alert>
              <InfoIcon className="h-4 w-4" />
              <AlertDescription>
                Use a transactional email service like SendGrid, Mailgun, Amazon SES, or Gmail SMTP for best deliverability.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="smtp_host">SMTP Host *</Label>
              <Input
                id="smtp_host"
                value={formData.smtp_host}
                onChange={(e) => setFormData({ ...formData, smtp_host: e.target.value })}
                placeholder="smtp.gmail.com or smtp.sendgrid.net"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="smtp_port">SMTP Port *</Label>
                <Input
                  id="smtp_port"
                  type="number"
                  value={formData.smtp_port}
                  onChange={(e) => setFormData({ ...formData, smtp_port: parseInt(e.target.value) || 587 })}
                  placeholder="587"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="from_email">From Email *</Label>
                <Input
                  id="from_email"
                  type="email"
                  value={formData.from_email}
                  onChange={(e) => setFormData({ ...formData, from_email: e.target.value })}
                  placeholder="noreply@school.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="smtp_username">SMTP Username *</Label>
              <Input
                id="smtp_username"
                value={formData.smtp_username}
                onChange={(e) => setFormData({ ...formData, smtp_username: e.target.value })}
                placeholder="your-email@example.com or API key"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="smtp_password">SMTP Password *</Label>
              <Input
                id="smtp_password"
                type="password"
                value={formData.smtp_password}
                onChange={(e) => setFormData({ ...formData, smtp_password: e.target.value })}
                placeholder="Enter SMTP password or API key"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="from_name">From Name</Label>
              <Input
                id="from_name"
                value={formData.from_name}
                onChange={(e) => setFormData({ ...formData, from_name: e.target.value })}
                placeholder="School Name"
              />
            </div>

            <div className="flex items-center gap-6">
              <div className="flex items-center space-x-2">
                <Switch
                  id="use_tls"
                  checked={formData.use_tls}
                  onCheckedChange={(checked) => setFormData({ ...formData, use_tls: checked, use_ssl: checked ? formData.use_ssl : false })}
                />
                <Label htmlFor="use_tls">Use TLS (Recommended)</Label>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="use_ssl"
                  checked={formData.use_ssl}
                  onCheckedChange={(checked) => setFormData({ ...formData, use_ssl: checked, use_tls: checked ? false : formData.use_tls })}
                />
                <Label htmlFor="use_ssl">Use SSL</Label>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="is_enabled"
                checked={formData.is_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, is_enabled: checked })}
              />
              <Label htmlFor="is_enabled">Enable Email Service</Label>
            </div>
          </div>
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
            disabled={saveMutation.isPending || !formData.smtp_host || !formData.smtp_username || !formData.smtp_password || !formData.from_email}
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

