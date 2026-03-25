import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSandboxSettings, updateSandboxMode } from "@/lib/api/communication";
import { useToast } from "@/hooks/useToast";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Box } from "@mui/material";

export function CommunicationSandboxToggle() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: tenant } = useQuery({
    queryKey: ["tenant-settings"],
    queryFn: async () => {
      return fetchSandboxSettings();
    },
  });

  const toggleSandbox = useMutation({
    mutationFn: async (enabled: boolean) => {
      await updateSandboxMode(enabled);
    },
    onSuccess: (_, enabled) => {
      queryClient.invalidateQueries({ queryKey: ["tenant-settings"] });
      toast({
        title: enabled ? "Sandbox mode enabled" : "Live mode enabled",
        description: enabled
          ? "All communications will be sent to test recipients only"
          : "Communications will now be sent to real recipients",
        variant: enabled ? "default" : "destructive",
      });
      setConfirmOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update sandbox mode",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleToggle = (checked: boolean) => {
    if (!checked) {
      // Enabling live mode - show confirmation
      setConfirmOpen(true);
    } else {
      // Enabling sandbox mode - no confirmation needed
      toggleSandbox.mutate(true);
    }
  };

  return (
    <>
      <Card sx={{ border: 2 }}>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {tenant?.communication_sandbox_mode ? (
                  <>
                    <SecurityIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
                    Communication Sandbox Mode
                  </>
                ) : (
                  <>
                    <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                    Live Communication Mode
                  </>
                )}
              </CardTitle>
              <CardDescription>
                {tenant?.communication_sandbox_mode
                  ? "Messages are sent to test recipients only"
                  : "Messages are sent to real recipients"}
              </CardDescription>
            </div>
            <Badge
              variant={
                tenant?.communication_sandbox_mode ? "secondary" : "default"
              }
            >
              {tenant?.communication_sandbox_mode ? "Testing" : "Production"}
            </Badge>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                {tenant?.communication_sandbox_mode
                  ? "Enable Live Mode"
                  : "Enable Sandbox Mode"}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {tenant?.communication_sandbox_mode
                  ? "Switch to production mode to send real communications"
                  : "Switch to sandbox mode for testing"}
              </Box>
            </Box>
            <Switch
              checked={!tenant?.communication_sandbox_mode}
              onCheckedChange={(checked) => handleToggle(!checked)}
              disabled={toggleSandbox.isPending}
            />
          </Box>

          {!tenant?.communication_sandbox_mode &&
            tenant?.sandbox_approved_at && (
              <Box sx={{ p: 1.5, border: 1, borderColor: 'success.main', borderRadius: 2, bgcolor: 'success.light', opacity: 0.9 }}>{/* TODO: bg-success/10 alpha color - approximated */}
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', mt: 0.25 }} />
                  <Box sx={{ fontSize: '0.875rem' }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Live mode activated</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>
                      Approved on{" "}
                      {new Date(
                        tenant.sandbox_approved_at
                      ).toLocaleDateString()}
                    </Box>
                  </Box>
                </Box>
              </Box>
            )}

          {tenant?.communication_sandbox_mode && (
            <Box sx={{ p: 1.5, border: 1, borderColor: 'warning.main', borderRadius: 2, bgcolor: 'warning.light', opacity: 0.9 }}>{/* TODO: bg-warning/10 alpha color - approximated */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main', mt: 0.25 }} />
                <Box sx={{ fontSize: '0.875rem' }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>Sandbox Mode Active</Box>
                  <Box component="p" sx={{ color: 'text.secondary' }}>
                    All outbound communications will be intercepted and sent to
                    test recipients only. No real parents, students, or staff
                    will receive messages.
                  </Box>
                </Box>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={() => toggleSandbox.mutate(false)}
        title="Enable Live Communication Mode?"
        description="This will allow real emails, SMS, and WhatsApp messages to be sent to parents, students, and staff. Are you sure you want to proceed?"
        confirmText="Enable Live Mode"
        variant="destructive"
      />
    </>
  );
}
