/**
 * Platform Admin Maintenance Mode
 * Enable/disable maintenance mode with custom messages
 */

import { useState, useEffect } from "react";

import CircularProgress from "@mui/material/CircularProgress";
import SaveIcon from "@mui/icons-material/Save";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  fetchPlatformMaintenanceMode,
  updatePlatformMaintenanceMode,
  type PlatformMaintenanceConfig,
} from "@/lib/api/platform";

export default function MaintenanceMode() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    enabled: false,
    message: "We're currently performing scheduled maintenance. Please check back soon.",
    scheduled_start: "",
    scheduled_end: "",
    allowed_ips: "",
  });

  const { data: config, isLoading, error, refetch } = useQuery({
    queryKey: ["maintenance-mode"],
    queryFn: () => fetchPlatformMaintenanceMode(),
  });

  const updateMutation = useMutation({
    mutationFn: (updates: Partial<PlatformMaintenanceConfig>) =>
      updatePlatformMaintenanceMode(updates),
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  // INV-TRUTH-001: a config outage is not maintenance-disabled with a sample
  // message; hide the saveable defaults and expose a retryable error instead.
  if (error) return <ErrorState error={error} retry={() => refetch()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Maintenance Mode</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Enable maintenance mode to temporarily disable access to the platform
        </Box>
      </div>

      {formData.enabled && (
        <Alert variant="destructive">
          <WarningIcon sx={{ height: 16, width: 16 }} />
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
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="enabled" sx={{ fontSize: '1rem' }}>Enable Maintenance Mode</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                When enabled, all users (except allowed IPs) will see the maintenance message
              </Box>
            </Box>
            <Switch
              id="enabled"
              checked={formData.enabled}
              onCheckedChange={(checked) => setFormData({ ...formData, enabled: checked })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="message">Maintenance Message</Label>
            <Textarea
              id="message"
              placeholder="Enter the message users will see during maintenance..."
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              rows={4}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              This message will be displayed to all users when maintenance mode is enabled
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="scheduled_start">Scheduled Start (Optional)</Label>
              <Input
                id="scheduled_start"
                type="datetime-local"
                value={formData.scheduled_start}
                onChange={(e) => setFormData({ ...formData, scheduled_start: e.target.value })}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Automatically enable maintenance mode at this time
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="scheduled_end">Scheduled End (Optional)</Label>
              <Input
                id="scheduled_end"
                type="datetime-local"
                value={formData.scheduled_end}
                onChange={(e) => setFormData({ ...formData, scheduled_end: e.target.value })}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Automatically disable maintenance mode at this time
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="allowed_ips">Allowed IP Addresses (Optional)</Label>
            <Input
              id="allowed_ips"
              placeholder="192.168.1.1, 10.0.0.1"
              value={formData.allowed_ips}
              onChange={(e) => setFormData({ ...formData, allowed_ips: e.target.value })}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Comma-separated list of IP addresses that can access the platform during maintenance
            </Box>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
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
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Save Configuration
                </>
              )}
            </Button>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20 }} />
            Important Notes
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5, ml: 2 }}>
            <li>Maintenance mode affects all users except those with allowed IP addresses</li>
            <li>Platform admins can always access the platform regardless of maintenance mode</li>
            <li>Changes take effect immediately</li>
            <li>Use scheduled start/end times for planned maintenance windows</li>
            <li>Remember to disable maintenance mode when maintenance is complete</li>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
