import { useState, useEffect } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import SaveIcon from '@mui/icons-material/Save';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useSecuritySettings } from '@/hooks/useSecuritySettings';
import { Box } from '@mui/material';
import { PasswordSettings } from './PasswordSettings';
import { MFAStatusCard } from './MFAStatusCard';
import { PrivacySettings, SecurityAlertSettings } from './PrivacyAndAlertSettings';
import { ErrorState } from '@/components/shared/ErrorState';

export function SecuritySettings() {
  const { user, profile } = useAuth();
  const { settings: dbSettings, isLoading, error, refetch, updateSettings } = useSecuritySettings();
  const prefsLoaded = dbSettings != null;

  const [settings, setSettings] = useState({
    sessionTimeout: 30,
    autoLogout: true,
    rememberDevice: true,
    profileVisibility: 'school' as 'private' | 'school' | 'public',
    dataSharing: false,
    analyticsTracking: true,
    loginAlerts: true,
    passwordChangeAlerts: true,
    securityAlerts: true,
  });

  useEffect(() => {
    if (dbSettings) {
      setSettings({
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
    if (!user || !profile) {
      toast.error('User not authenticated');
      return;
    }
    if (!prefsLoaded) {
      toast.error('Security preferences must load before saving');
      return;
    }
    updateSettings.mutate({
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
        <CircularProgress
          sx={{
            height: { sm: 24 },
            width: { sm: 24 },
            animation: 'spin 1s linear infinite',
            color: 'primary.main',
          }}
        />
      </Box>
    );
  }
  if (error)
    return (
      <ErrorState
        error={error}
        title="Security preferences unavailable"
        retry={() => {
          void refetch();
        }}
      />
    );

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      <PasswordSettings />

      <MFAStatusCard />

      {/* Session Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Session Settings</CardTitle>
        </CardHeader>
        <CardContent
          sx={{
            display: { sm: 'flex' },
            flexDirection: { sm: 'column' },
            gap: { sm: 1.5 },
            p: { md: 3 },
          }}
        >
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box
              sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}
            >
              <Label htmlFor="sessionTimeout" sx={{ fontSize: { md: '0.875rem' } }}>
                Session Timeout (minutes)
              </Label>
              <Input
                id="sessionTimeout"
                type="number"
                value={settings.sessionTimeout}
                onChange={(e) =>
                  setSettings({ ...settings, sessionTimeout: parseInt(e.target.value) })
                }
                sx={{ minHeight: { md: '40px' } }}
              />
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: { md: 'center' },
                justifyContent: 'space-between',
                gap: { sm: 1.5 },
              }}
            >
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Auto Logout</Label>
                <Box
                  component="p"
                  sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}
                >
                  Automatically log out after session timeout
                </Box>
              </Box>
              <Switch
                checked={settings.autoLogout}
                onCheckedChange={(checked) => setSettings({ ...settings, autoLogout: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            <Separator />
            <Box
              sx={{
                display: 'flex',
                alignItems: { md: 'center' },
                justifyContent: 'space-between',
                gap: { sm: 1.5 },
              }}
            >
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Remember Device</Label>
                <Box
                  component="p"
                  sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}
                >
                  Keep me logged in on this device
                </Box>
              </Box>
              <Switch
                checked={settings.rememberDevice}
                onCheckedChange={(checked) => setSettings({ ...settings, rememberDevice: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      <PrivacySettings
        settings={settings}
        onChange={(updates) => setSettings((prev) => ({ ...prev, ...updates }))}
      />

      <SecurityAlertSettings
        settings={settings}
        onChange={(updates) => setSettings((prev) => ({ ...prev, ...updates }))}
      />

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          position: 'sticky',
          bottom: 0,
          py: 2,
          bgcolor: 'background.paper',
        }}
      >
        <Button
          onClick={handleSave}
          disabled={!prefsLoaded}
          sx={{ width: { sm: 'auto' }, height: { md: 40 } }}
        >
          <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Save Security Settings
        </Button>
      </Box>
    </Box>
  );
}
