import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SaveIcon from "@mui/icons-material/Save";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updatePassword } from "@/lib/services/authService";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSecuritySettings } from "@/hooks/useSecuritySettings";
import { Box } from "@mui/material";

export function SecuritySettings() {
  const { user, profile } = useAuth();
  const { settings: dbSettings, isLoading, updateSettings } = useSecuritySettings();
  
  const [passwordSettings, setPasswordSettings] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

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

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  // Load settings from database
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
    if (!user || !profile) {
      toast.error("User not authenticated");
      return;
    }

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

  const handlePasswordChange = async () => {
    if (passwordSettings.newPassword !== passwordSettings.confirmPassword) {
      toast.error("Passwords do not match!");
      return;
    }

    if (passwordSettings.newPassword.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }

    try {
      await updatePassword(passwordSettings.newPassword);

      toast.success("Password changed successfully");
      setPasswordSettings({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to change password:', error);
      });
      toast.error("Failed to change password");
    }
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
      {/* Password Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, fontSize: { md: '1.25rem' } }}>
            <VpnKeyIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Password Settings
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="currentPassword" sx={{ fontSize: { md: '0.875rem' } }}>Current Password</Label>
              <Box sx={{ position: 'relative' }}>
                <Input
                  id="currentPassword"
                  type={showPasswords.current ? "text" : "password"}
                  value={passwordSettings.currentPassword}
                  onChange={(e) => setPasswordSettings({ ...passwordSettings, currentPassword: e.target.value })}
                  sx={{ minHeight: { md: '40px' }, pr: 5 }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  sx={{ position: 'absolute', right: 0, top: 0, height: '100%', px: 1.5, py: 1, touchAction: 'manipulation', '&:hover': { bgcolor: 'transparent' } }}
                  onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                >
                  {showPasswords.current ? <VisibilityOffIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} /> : <VisibilityIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />}
                </Button>
              </Box>
            </Box>
            
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="newPassword" sx={{ fontSize: { md: '0.875rem' } }}>New Password</Label>
              <Box sx={{ position: 'relative' }}>
                <Input
                  id="newPassword"
                  type={showPasswords.new ? "text" : "password"}
                  value={passwordSettings.newPassword}
                  onChange={(e) => setPasswordSettings({ ...passwordSettings, newPassword: e.target.value })}
                  sx={{ minHeight: { md: '40px' }, pr: 5 }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  sx={{ position: 'absolute', right: 0, top: 0, height: '100%', px: 1.5, py: 1, touchAction: 'manipulation', '&:hover': { bgcolor: 'transparent' } }}
                  onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                >
                  {showPasswords.new ? <VisibilityOffIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} /> : <VisibilityIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />}
                </Button>
              </Box>
            </Box>
            
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="confirmPassword" sx={{ fontSize: { md: '0.875rem' } }}>Confirm New Password</Label>
              <Box sx={{ position: 'relative' }}>
                <Input
                  id="confirmPassword"
                  type={showPasswords.confirm ? "text" : "password"}
                  value={passwordSettings.confirmPassword}
                  onChange={(e) => setPasswordSettings({ ...passwordSettings, confirmPassword: e.target.value })}
                  sx={{ minHeight: { md: '40px' }, pr: 5 }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  sx={{ position: 'absolute', right: 0, top: 0, height: '100%', px: 1.5, py: 1, touchAction: 'manipulation', '&:hover': { bgcolor: 'transparent' } }}
                  onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                >
                  {showPasswords.confirm ? <VisibilityOffIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} /> : <VisibilityIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />}
                </Button>
              </Box>
            </Box>
            
            <Button onClick={handlePasswordChange} sx={{ width: '100%', height: { md: 40 }, minHeight: '52px', touchAction: 'manipulation' }}>
              <VpnKeyIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
              Change Password
            </Button>
          </Box>
        </CardContent>
      </Card>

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
              <Switch
                checked={settings.twoFactorEnabled}
                onCheckedChange={(checked) => setSettings({ ...settings, twoFactorEnabled: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            
            {settings.twoFactorEnabled && (
              <>
                <Separator />
                <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
                  <Label htmlFor="twoFactorMethod" sx={{ fontSize: { md: '1rem' } }}>2FA Method</Label>
                  <Select
                    value={settings.twoFactorMethod}
                    onValueChange={(value) => setSettings({ ...settings, twoFactorMethod: value as 'sms' | 'email' | 'authenticator' })}
                  >
                    <SelectTrigger id="twoFactorMethod" sx={{ height: { md: 44 }, minHeight: { md: '40px' } }}>
                      <SelectValue placeholder="Select 2FA method" />
                    </SelectTrigger>
                    <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                      <SelectItem value="sms">SMS</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="authenticator">Authenticator App</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
              </>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Session Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Session Settings</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="sessionTimeout" sx={{ fontSize: { md: '0.875rem' } }}>Session Timeout (minutes)</Label>
              <Input
                id="sessionTimeout"
                type="number"
                value={settings.sessionTimeout}
                onChange={(e) => setSettings({ ...settings, sessionTimeout: parseInt(e.target.value) })}
                sx={{ minHeight: { md: '40px' } }}
              />
            </Box>
            
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Auto Logout</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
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
            
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Remember Device</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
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

      {/* Privacy Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Privacy Settings</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="profileVisibility" sx={{ fontSize: { md: '1rem' } }}>Profile Visibility</Label>
              <Select
                value={settings.profileVisibility}
                onValueChange={(value) => setSettings({ ...settings, profileVisibility: value as 'private' | 'school' | 'public' })}
              >
                <SelectTrigger id="profileVisibility" sx={{ height: { md: 44 }, minHeight: { md: '40px' } }}>
                  <SelectValue placeholder="Select visibility" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  <SelectItem value="private">Private</SelectItem>
                  <SelectItem value="school">School Only</SelectItem>
                  <SelectItem value="public">Public</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Data Sharing</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Allow data sharing for research purposes
                </Box>
              </Box>
              <Switch
                checked={settings.dataSharing}
                onCheckedChange={(checked) => setSettings({ ...settings, dataSharing: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Analytics Tracking</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Help improve the platform with usage analytics
                </Box>
              </Box>
              <Switch
                checked={settings.analyticsTracking}
                onCheckedChange={(checked) => setSettings({ ...settings, analyticsTracking: checked })}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Security Alerts */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20 }} />
            Security Alerts
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Login Alerts</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get notified of new login attempts
                </Box>
              </Box>
              <Switch
                checked={settings.loginAlerts}
                onCheckedChange={(checked) => setSettings({ ...settings, loginAlerts: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Password Change Alerts</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get notified when password is changed
                </Box>
              </Box>
              <Switch
                checked={settings.passwordChangeAlerts}
                onCheckedChange={(checked) => setSettings({ ...settings, passwordChangeAlerts: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Security Alerts</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get notified of security-related activities
                </Box>
              </Box>
              <Switch
                checked={settings.securityAlerts}
                onCheckedChange={(checked) => setSettings({ ...settings, securityAlerts: checked })}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Save Button */}
      {/* TODO: bg-background/95 backdrop-blur - complex Tailwind glass effect, use bgcolor approximation */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: 2, bgcolor: 'background.paper' }}>
        <Button onClick={handleSave} sx={{ width: { sm: 'auto' }, height: { md: 40 } }}>
          <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Save Security Settings
        </Button>
      </Box>
    </Box>
  );
}
