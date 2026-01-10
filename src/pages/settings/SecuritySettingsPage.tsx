/**
 * Security Settings Page
 * Manage user security settings including 2FA and privacy
 */

import SecurityIcon from "@mui/icons-material/Security";
import { ErrorState } from "@/components/shared/ErrorState";
import LockIcon from "@mui/icons-material/Lock";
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
import { useTranslation } from "react-i18next";

export default function SecuritySettingsPage() {
  const { t } = useTranslation('pages');
  const { settings, isLoading, updateSettings, error } = useSecuritySettings();
  const [localSettings, setLocalSettings] = useState<SecuritySettings | null>(null);

  useEffect(() => {
    if (settings) setLocalSettings(settings);
  }, [settings]);

  if (isLoading || !localSettings) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const handleChange = (key: keyof SecuritySettings, value: unknown) => {
    setLocalSettings({ ...localSettings, [key]: value });
  };

  const handleSave = () => {
    updateSettings.mutate(localSettings);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Security Settings" description="Manage your security preferences" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">2FA</CardTitle>
            <LockIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localSettings.two_factor_enabled ? "text-green-600" : "text-gray-400"}`}>{localSettings.two_factor_enabled ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Session Timeout</CardTitle>
            <SecurityIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{localSettings.session_timeout_minutes} min</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Profile Visibility</CardTitle>
            <VisibilityIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600 capitalize">{localSettings.profile_visibility}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Alerts</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localSettings.security_alerts_enabled ? "text-green-600" : "text-gray-400"}`}>{localSettings.security_alerts_enabled ? "On" : "Off"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Two-Factor Authentication</CardTitle><CardDescription>Add an extra layer of security</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between"><Label>Enable 2FA</Label><Switch checked={localSettings.two_factor_enabled} onCheckedChange={(v) => handleChange("two_factor_enabled", v)} /></div>
          {localSettings.two_factor_enabled && (
            <div className="space-y-2">
              <Label>Method</Label>
              <Select value={localSettings.two_factor_method || ""} onValueChange={(v) => handleChange("two_factor_method", v)}>
                <SelectTrigger><SelectValue placeholder="Select method" /></SelectTrigger>
                <SelectContent><SelectItem value="sms">SMS</SelectItem><SelectItem value="email">Email</SelectItem><SelectItem value="authenticator">Authenticator App</SelectItem></SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Session Settings</CardTitle><CardDescription>Control session behavior</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between"><Label>Auto Logout</Label><Switch checked={localSettings.auto_logout_enabled} onCheckedChange={(v) => handleChange("auto_logout_enabled", v)} /></div>
          <div className="flex items-center justify-between"><Label>Remember Device</Label><Switch checked={localSettings.remember_device_enabled} onCheckedChange={(v) => handleChange("remember_device_enabled", v)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Privacy</CardTitle><CardDescription>Manage data preferences</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Profile Visibility</Label>
            <Select value={localSettings.profile_visibility} onValueChange={(v) => handleChange("profile_visibility", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="private">Private</SelectItem><SelectItem value="school">School Only</SelectItem><SelectItem value="public">Public</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between"><Label>Data Sharing</Label><Switch checked={localSettings.data_sharing_enabled} onCheckedChange={(v) => handleChange("data_sharing_enabled", v)} /></div>
          <div className="flex items-center justify-between"><Label>Analytics Tracking</Label><Switch checked={localSettings.analytics_tracking_enabled} onCheckedChange={(v) => handleChange("analytics_tracking_enabled", v)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Alerts</CardTitle><CardDescription>Security notifications</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between"><Label>Login Alerts</Label><Switch checked={localSettings.login_alerts_enabled} onCheckedChange={(v) => handleChange("login_alerts_enabled", v)} /></div>
          <div className="flex items-center justify-between"><Label>Password Change Alerts</Label><Switch checked={localSettings.password_change_alerts_enabled} onCheckedChange={(v) => handleChange("password_change_alerts_enabled", v)} /></div>
          <div className="flex items-center justify-between"><Label>Security Alerts</Label><Switch checked={localSettings.security_alerts_enabled} onCheckedChange={(v) => handleChange("security_alerts_enabled", v)} /></div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={updateSettings.isPending}>
        {updateSettings.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
        Save Settings
      </Button>
    </div>
  );
}
