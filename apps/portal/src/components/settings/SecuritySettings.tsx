import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SaveIcon from "@mui/icons-material/Save";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSecuritySettings } from "@/hooks/useSecuritySettings";
import { Box } from "@mui/material";
import { PasswordSettings } from "./PasswordSettings";
import { PrivacySettings, SecurityAlertSettings } from "./PrivacyAndAlertSettings";

export function SecuritySettings() {
  const { user, profile } = useAuth();
  const { settings: dbSettings, isLoading, updateSettings } = useSecuritySettings();

  const [settings, setSettings] = useState({
    twoFactorEnabled: false,
    twoFactorMethod: "sms" as 'sms' | 'email' | 'authenticator',
    sessionTimeout: 30,
    autoLogout: true,
    rememberDevice: true,
    profileVisibility: "school" as 'private' | 'school' | 'public',
    dataSharing: false,
    analyticsTracking: true,
    loginAlerts: true,
    passwordChangeAlerts: true,
    securityAlerts: true,
  });

  useEffect(() => {
    if (dbSettings) {
      setSettings({
        twoFactorEnabled: dbSettings.two_factor_enabled,
        twoFactorMethod: (dbSettings.two_factor_method || 'sms') as 'sms' | 'email' | 'authenticator',
        sessionTimeout: dbSettings.session_timeout_minutes,
        autoLogout: dbSettings.auto_logout_enabled,
        rememberDevice: dbSettings.remember_device_enabled,
        profileVisibility: dbSettings.profile_visibility,
        dataSharing: dbSettings.data_sharing_enabled,
        analyticsTracking: dbSettings.analytics_tracking_enabled,
        loginAlerts: dbSettings.login_alerts_enabled,
        passwordChangeAlerts: dbSettings.password_change_alerts_enabled,
        securityAlerts: dbSettings.security_alerts_enabled,
      });
    }
  }, [dbSettings]);

  const handleSave = async () => {
    if (!user || !profile) { toast.error("User not authenticated"); return; }
    updateSettings.mutate({
      two_factor_enabled: settings.twoFactorEnabled,
      two_factor_method: settings.twoFactorMethod,
      session_timeout_minutes: settings.sessionTimeout,
      auto_logout_enabled: settings.autoLogout,
      remember_device_enabled: settings.rememberDevice,
      profile_visibility: settings.profileVisibility,
      data_sharing_enabled: settings.dataSharing,
      analytics_tracking_enabled: settings.analyticsTracking,
      login_alerts_enabled: settings.loginAlerts,
      password_change_alerts_enabled: settings.passwordChangeAlerts,
      security_alerts_enabled: settings.securityAlerts,
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: { sm: 3 } }}>
        <CircularProgress sx={{ height: { sm: 24 }, width: { sm: 24 }, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      <PasswordSettings />

      {/* Two-Factor Authentication */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, fontSize: { md: '1.25rem' } }}>
            <SmartphoneIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Two-Factor Authentication
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Enable 2FA</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                  Add an extra layer of security to your account
                </Box>
              </Box>
              <Switch checked={settings.twoFactorEnabled} onCheckedChange={(checked) => setSettings({ ...settings, twoFactorEnabled: checked })} sx={{ touchAction: 'manipulation' }} />
            </Box>
            {settings.twoFactorEnabled && (
              <>
                <Separator />
                <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
                  <Label htmlFor="twoFactorMethod" sx={{ fontSize: { md: '1rem' } }}>2FA Method</Label>
                  <Select value={settings.twoFactorMethod} onValueChange={(value) => setSettings({ ...settings, twoFactorMethod: value as 'sms' | 'email' | 'authenticator' })}>
                    <SelectTrigger id="twoFactorMethod" sx={{ height: { md: 44 }, minHeight: { md: '40px' } }}><SelectValue placeholder="Select 2FA method" /></SelectTrigger>
                    <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}><SelectItem value="sms">SMS</SelectItem><SelectItem value="email">Email</SelectItem><SelectItem value="authenticator">Authenticator App</SelectItem></SelectContent>
                  </Select>
                </Box>
              </>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Session Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}><CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Session Settings</CardTitle></CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="sessionTimeout" sx={{ fontSize: { md: '0.875rem' } }}>Session Timeout (minutes)</Label>
              <Input id="sessionTimeout" type="number" value={settings.sessionTimeout} onChange={(e) => setSettings({ ...settings, sessionTimeout: parseInt(e.target.value) })} sx={{ minHeight: { md: '40px' } }} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Auto Logout</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>Automatically log out after session timeout</Box>
              </Box>
              <Switch checked={settings.autoLogout} onCheckedChange={(checked) => setSettings({ ...settings, autoLogout: checked })} sx={{ touchAction: 'manipulation' }} />
            </Box>
            <Separator />
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Remember Device</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>Keep me logged in on this device</Box>
              </Box>
              <Switch checked={settings.rememberDevice} onCheckedChange={(checked) => setSettings({ ...settings, rememberDevice: checked })} sx={{ touchAction: 'manipulation' }} />
            </Box>
          </Box>
        </CardContent>
      </Card>

      <PrivacySettings
        settings={settings}
        onChange={(updates) => setSettings(prev => ({ ...prev, ...updates }))}
      />

      <SecurityAlertSettings
        settings={settings}
        onChange={(updates) => setSettings(prev => ({ ...prev, ...updates }))}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: 2, bgcolor: 'background.paper' }}>
        <Button onClick={handleSave} sx={{ width: { sm: 'auto' }, height: { md: 40 } }}>
          <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Save Security Settings
        </Button>
      </Box>
    </Box>
  );
}
