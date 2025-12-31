/**
 * Platform Admin Maintenance Mode
 * Enable/disable maintenance mode with custom messages
 */

import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import SaveIcon from "@mui/icons-material/Save";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";

interface MaintenanceConfig {
  id: string;
  enabled: boolean;
  message: string;
  scheduled_start?: string;
  scheduled_end?: string;
  allowed_ips?: string[];
  updated_at: string;
  updated_by?: string;
}

export default function MaintenanceMode() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    enabled: false,
    message: "We're currently performing scheduled maintenance. Please check back soon.",
    scheduled_start: "",
    scheduled_end: "",
    allowed_ips: "",
  });

  const { data: config, isLoading } = useQuery({
    queryKey: ["maintenance-mode"],
    queryFn: async () => {
      // Check if maintenance_mode table exists, otherwise use feature flags
      const { data, error } = await supabase
        .from("platform_settings")
        .select("*")
        .eq("key", "maintenance_mode")
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        // Table doesn't exist, use feature flag approach
        const { data: flagData } = await supabase
          .from("platform.feature_flags")
          .select("value")
          .eq("key", "maintenance_mode")
          .maybeSingle();

        if (flagData) {
          const value = flagData.value as { enabled?: boolean; message?: string } | boolean;
          return {
            enabled: typeof value === "boolean" ? value : value?.enabled || false,
            message: typeof value === "object" ? value.message || "" : "",
          } as Partial<MaintenanceConfig>;
        }
      }

      if (data) {
        const parsed = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
        return parsed as MaintenanceConfig;
      }

      return { enabled: false, message: "" } as Partial<MaintenanceConfig>;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<MaintenanceConfig>) => {
      // Try to update platform_settings first
      const { error: settingsError } = await supabase
        .from("platform_settings")
        .upsert({
          key: "maintenance_mode",
          value: updates,
          updated_at: new Date().toISOString(),
        });

      if (settingsError && settingsError.code !== "42P01") {
        // If table doesn't exist, use feature flags
        const { error: flagError } = await supabase
          .from("platform.feature_flags")
          .upsert({
            key: "maintenance_mode",
            value: updates,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: "key",
          });

        if (flagError) throw flagError;
      } else if (settingsError) {
        throw settingsError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["maintenance-mode"] });
      toast.success(
        formData.enabled
          ? "Maintenance mode enabled"
          : "Maintenance mode disabled"
      );
    },
    onError: (error: Error) => {
      toast.error(`Failed to update maintenance mode: ${error.message}`);
    },
  });

  // Load existing config
  useEffect(() => {
    if (config) {
      setFormData({
        enabled: config.enabled || false,
        message: config.message || "",
        scheduled_start: config.scheduled_start || "",
        scheduled_end: config.scheduled_end || "",
        allowed_ips: config.allowed_ips?.join(", ") || "",
      });
    }
  }, [config]);

  const handleSave = () => {
    const allowedIps = formData.allowed_ips
      .split(",")
      .map((ip) => ip.trim())
      .filter(Boolean);

    updateMutation.mutate({
      enabled: formData.enabled,
      message: formData.message,
      scheduled_start: formData.scheduled_start || undefined,
      scheduled_end: formData.scheduled_end || undefined,
      allowed_ips: allowedIps.length > 0 ? allowedIps : undefined,
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Maintenance Mode</h1>
        <p className="text-muted-foreground">
          Enable maintenance mode to temporarily disable access to the platform
        </p>
      </div>

      {formData.enabled && (
        <Alert variant="destructive">
          <WarningIcon className="h-4 w-4" />
          <AlertDescription>
            <strong>Maintenance mode is currently ENABLED.</strong> Users will see the maintenance message and cannot access the platform (except allowed IPs).
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Maintenance Configuration</CardTitle>
          <CardDescription>
            Configure maintenance mode settings and messages
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="enabled" className="text-base">Enable Maintenance Mode</Label>
              <p className="text-sm text-muted-foreground">
                When enabled, all users (except allowed IPs) will see the maintenance message
              </p>
            </div>
            <Switch
              id="enabled"
              checked={formData.enabled}
              onCheckedChange={(checked) => setFormData({ ...formData, enabled: checked })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Maintenance Message</Label>
            <Textarea
              id="message"
              placeholder="Enter the message users will see during maintenance..."
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              This message will be displayed to all users when maintenance mode is enabled
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="scheduled_start">Scheduled Start (Optional)</Label>
              <Input
                id="scheduled_start"
                type="datetime-local"
                value={formData.scheduled_start}
                onChange={(e) => setFormData({ ...formData, scheduled_start: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Automatically enable maintenance mode at this time
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="scheduled_end">Scheduled End (Optional)</Label>
              <Input
                id="scheduled_end"
                type="datetime-local"
                value={formData.scheduled_end}
                onChange={(e) => setFormData({ ...formData, scheduled_end: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Automatically disable maintenance mode at this time
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="allowed_ips">Allowed IP Addresses (Optional)</Label>
            <Input
              id="allowed_ips"
              placeholder="192.168.1.1, 10.0.0.1"
              value={formData.allowed_ips}
              onChange={(e) => setFormData({ ...formData, allowed_ips: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Comma-separated list of IP addresses that can access the platform during maintenance
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (config) {
                  setFormData({
                    enabled: config.enabled || false,
                    message: config.message || "",
                    scheduled_start: config.scheduled_start || "",
                    scheduled_end: config.scheduled_end || "",
                    allowed_ips: config.allowed_ips?.join(", ") || "",
                  });
                }
              }}
            >
              Reset
            </Button>
            <Button onClick={handleSave} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon className="mr-2 h-4 w-4" />
                  Save Configuration
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <WarningIcon className="h-5 w-5" />
            Important Notes
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <ul className="list-disc list-inside space-y-1 ml-4">
            <li>Maintenance mode affects all users except those with allowed IP addresses</li>
            <li>Platform admins can always access the platform regardless of maintenance mode</li>
            <li>Changes take effect immediately</li>
            <li>Use scheduled start/end times for planned maintenance windows</li>
            <li>Remember to disable maintenance mode when maintenance is complete</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

