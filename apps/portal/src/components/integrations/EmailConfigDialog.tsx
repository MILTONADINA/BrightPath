import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";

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
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { SmtpFormFields } from "./SmtpFormFields";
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
          <SmtpFormFields formData={formData} onChange={setFormData} />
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
