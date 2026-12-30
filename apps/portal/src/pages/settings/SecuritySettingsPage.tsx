/**
 * Security Settings Page
 * Manage user security settings including 2FA and privacy
 */

import SecurityIcon from "@mui/icons-material/Security";

import VisibilityIcon from "@mui/icons-material/Visibility";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useSecuritySettings, type SecuritySettings } from "@/hooks/useSecuritySettings";
import { MFAStatusCard } from "@/components/settings/MFAStatusCard";
import { ErrorState } from "@/components/shared/ErrorState";

import Box from "@mui/material/Box";

export default function SecuritySettingsPage() {
  const { settings, isLoading, isError, error, refetch, updateSettings } = useSecuritySettings();
  const [localSettings, setLocalSettings] = useState<SecuritySettings | null>(null);

  useEffect(() => {
    if (settings) setLocalSettings(settings);
  }, [settings]);

  if (isError && !localSettings) {
    return <ErrorState error={error} title="Security settings unavailable" retry={() => { void refetch(); }} />;
  }

  if (isLoading || !localSettings) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const handleChange = (key: keyof SecuritySettings, value: unknown) => {
    setLocalSettings({ ...localSettings, [key]: value });
  };

  const handleSave = () => {
    updateSettings.mutate({
      session_timeout_minutes: localSettings.session_timeout_minutes,
      auto_logout_enabled: localSettings.auto_logout_enabled,
      remember_device_enabled: localSettings.remember_device_enabled,
      profile_visibility: localSettings.profile_visibility,
      data_sharing_enabled: localSettings.data_sharing_enabled,
      analytics_tracking_enabled: localSettings.analytics_tracking_enabled,
      login_alerts_enabled: localSettings.login_alerts_enabled,
      password_change_alerts_enabled: localSettings.password_change_alerts_enabled,
      security_alerts_enabled: localSettings.security_alerts_enabled,
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Security Settings" description="Manage your security preferences" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Session Timeout</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{localSettings.session_timeout_minutes} min</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Profile Visibility</CardTitle>
            <VisibilityIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600', textTransform: 'capitalize' }}>{localSettings.profile_visibility}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Alerts</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localSettings.security_alerts_enabled ? "text-green-600" : "text-gray-400"}`}>{localSettings.security_alerts_enabled ? "On" : "Off"}</div></CardContent>
        </Card>
      </Box>

      <MFAStatusCard />

      <Card>
        <CardHeader><CardTitle>Session Settings</CardTitle><CardDescription>Control session behavior</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Auto Logout</Label><Switch checked={localSettings.auto_logout_enabled} onCheckedChange={(v) => handleChange("auto_logout_enabled", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Remember Device</Label><Switch checked={localSettings.remember_device_enabled} onCheckedChange={(v) => handleChange("remember_device_enabled", v)} /></Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Privacy</CardTitle><CardDescription>Manage data preferences</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Profile Visibility</Label>
            <Select value={localSettings.profile_visibility} onValueChange={(v) => handleChange("profile_visibility", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="private">Private</SelectItem><SelectItem value="school">School Only</SelectItem><SelectItem value="public">Public</SelectItem></SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Data Sharing</Label><Switch checked={localSettings.data_sharing_enabled} onCheckedChange={(v) => handleChange("data_sharing_enabled", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Analytics Tracking</Label><Switch checked={localSettings.analytics_tracking_enabled} onCheckedChange={(v) => handleChange("analytics_tracking_enabled", v)} /></Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Alerts</CardTitle><CardDescription>Security notifications</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Login Alerts</Label><Switch checked={localSettings.login_alerts_enabled} onCheckedChange={(v) => handleChange("login_alerts_enabled", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Password Change Alerts</Label><Switch checked={localSettings.password_change_alerts_enabled} onCheckedChange={(v) => handleChange("password_change_alerts_enabled", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Security Alerts</Label><Switch checked={localSettings.security_alerts_enabled} onCheckedChange={(v) => handleChange("security_alerts_enabled", v)} /></Box>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={updateSettings.isPending}>
        {updateSettings.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : null}
        Save Settings
      </Button>
    </Box>
  );
}
