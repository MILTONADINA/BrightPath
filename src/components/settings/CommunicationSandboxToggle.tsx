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
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

export function CommunicationSandboxToggle() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: tenant } = useQuery({
    queryKey: ["tenant-settings"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile?.tenant_id) throw new Error("Profile not found");

      const { data, error } = await supabase
        .from("tenants")
        .select(
          "communication_sandbox_mode, sandbox_approved_by, sandbox_approved_at"
        )
        .eq("id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Tenant configuration not found");
      return data;
    },
  });

  const toggleSandbox = useMutation({
    mutationFn: async (enabled: boolean) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile?.tenant_id) throw new Error("Profile not found");

      const updates: Record<string, boolean | string> = {
        communication_sandbox_mode: enabled,
      };

      if (!enabled) {
        updates.sandbox_approved_by = user.id;
        updates.sandbox_approved_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from("tenants")
        .update(updates)
        .eq("id", profile.tenant_id);

      if (error) throw error;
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
      <Card className="border-2">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                {tenant?.communication_sandbox_mode ? (
                  <>
                    <SecurityIcon className="h-5 w-5 text-warning" />
                    Communication Sandbox Mode
                  </>
                ) : (
                  <>
                    <CheckCircleIcon className="h-5 w-5 text-success" />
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
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {tenant?.communication_sandbox_mode
                  ? "Enable Live Mode"
                  : "Enable Sandbox Mode"}
              </p>
              <p className="text-sm text-muted-foreground">
                {tenant?.communication_sandbox_mode
                  ? "Switch to production mode to send real communications"
                  : "Switch to sandbox mode for testing"}
              </p>
            </div>
            <Switch
              checked={!tenant?.communication_sandbox_mode}
              onCheckedChange={(checked) => handleToggle(!checked)}
              disabled={toggleSandbox.isPending}
            />
          </div>

          {!tenant?.communication_sandbox_mode &&
            tenant?.sandbox_approved_at && (
              <div className="p-3 border border-success bg-success/10 rounded-lg">
                <div className="flex items-start gap-2">
                  <CheckCircleIcon className="h-5 w-5 text-success mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium">Live mode activated</p>
                    <p className="text-muted-foreground">
                      Approved on{" "}
                      {new Date(
                        tenant.sandbox_approved_at
                      ).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            )}

          {tenant?.communication_sandbox_mode && (
            <div className="p-3 border border-warning bg-warning/10 rounded-lg">
              <div className="flex items-start gap-2">
                <WarningIcon className="h-5 w-5 text-warning mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium">Sandbox Mode Active</p>
                  <p className="text-muted-foreground">
                    All outbound communications will be intercepted and sent to
                    test recipients only. No real parents, students, or staff
                    will receive messages.
                  </p>
                </div>
              </div>
            </div>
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
