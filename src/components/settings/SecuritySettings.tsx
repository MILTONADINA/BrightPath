import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, Key, Smartphone, Eye, EyeOff, Save, AlertTriangle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSecuritySettings } from "@/hooks/useSecuritySettings";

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
      const { error } = await supabase.auth.updateUser({
        password: passwordSettings.newPassword
      });

      if (error) throw error;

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
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Password Settings */}
      <Card>
        <CardHeader className="p-4 md:p-6">
          <CardTitle className="flex items-center gap-2 text-lg md:text-xl">
            <Key className="h-4 w-4 md:h-5 md:w-5" />
            Password Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 md:p-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <div className="relative">
                <Input
                  id="currentPassword"
                  type={showPasswords.current ? "text" : "password"}
                  value={passwordSettings.currentPassword}
                  onChange={(e) => setPasswordSettings({ ...passwordSettings, currentPassword: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                >
                  {showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPasswords.new ? "text" : "password"}
                  value={passwordSettings.newPassword}
                  onChange={(e) => setPasswordSettings({ ...passwordSettings, newPassword: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                >
                  {showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showPasswords.confirm ? "text" : "password"}
                  value={passwordSettings.confirmPassword}
                  onChange={(e) => setPasswordSettings({ ...passwordSettings, confirmPassword: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                >
                  {showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            
            <Button onClick={handlePasswordChange} className="w-full h-11 md:h-10">
              <Key className="h-4 w-4 mr-2" />
              Change Password
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Two-Factor Authentication */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Two-Factor Authentication
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable 2FA</Label>
                <p className="text-sm text-muted-foreground">
                  Add an extra layer of security to your account
                </p>
              </div>
              <Switch
                checked={settings.twoFactorEnabled}
                onCheckedChange={(checked) => setSettings({ ...settings, twoFactorEnabled: checked })}
              />
            </div>
            
            {settings.twoFactorEnabled && (
              <>
                <Separator />
                <div className="space-y-2">
                  <Label htmlFor="twoFactorMethod" className="text-sm md:text-base">2FA Method</Label>
                  <Select
                    value={settings.twoFactorMethod}
                    onValueChange={(value) => setSettings({ ...settings, twoFactorMethod: value as 'sms' | 'email' | 'authenticator' })}
                  >
                    <SelectTrigger id="twoFactorMethod" className="h-10 md:h-11">
                      <SelectValue placeholder="Select 2FA method" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover z-50">
                      <SelectItem value="sms">SMS</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="authenticator">Authenticator App</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Session Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Session Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
              <Input
                id="sessionTimeout"
                type="number"
                value={settings.sessionTimeout}
                onChange={(e) => setSettings({ ...settings, sessionTimeout: parseInt(e.target.value) })}
              />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto Logout</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically log out after session timeout
                </p>
              </div>
              <Switch
                checked={settings.autoLogout}
                onCheckedChange={(checked) => setSettings({ ...settings, autoLogout: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Remember Device</Label>
                <p className="text-sm text-muted-foreground">
                  Keep me logged in on this device
                </p>
              </div>
              <Switch
                checked={settings.rememberDevice}
                onCheckedChange={(checked) => setSettings({ ...settings, rememberDevice: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Privacy Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profileVisibility" className="text-sm md:text-base">Profile Visibility</Label>
              <Select
                value={settings.profileVisibility}
                onValueChange={(value) => setSettings({ ...settings, profileVisibility: value as 'private' | 'school' | 'public' })}
              >
                <SelectTrigger id="profileVisibility" className="h-10 md:h-11">
                  <SelectValue placeholder="Select visibility" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="private">Private</SelectItem>
                  <SelectItem value="school">School Only</SelectItem>
                  <SelectItem value="public">Public</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Data Sharing</Label>
                <p className="text-sm text-muted-foreground">
                  Allow data sharing for research purposes
                </p>
              </div>
              <Switch
                checked={settings.dataSharing}
                onCheckedChange={(checked) => setSettings({ ...settings, dataSharing: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Analytics Tracking</Label>
                <p className="text-sm text-muted-foreground">
                  Help improve the platform with usage analytics
                </p>
              </div>
              <Switch
                checked={settings.analyticsTracking}
                onCheckedChange={(checked) => setSettings({ ...settings, analyticsTracking: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security Alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Security Alerts
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Login Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified of new login attempts
                </p>
              </div>
              <Switch
                checked={settings.loginAlerts}
                onCheckedChange={(checked) => setSettings({ ...settings, loginAlerts: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Password Change Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when password is changed
                </p>
              </div>
              <Switch
                checked={settings.passwordChangeAlerts}
                onCheckedChange={(checked) => setSettings({ ...settings, passwordChangeAlerts: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Security Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified of security-related activities
                </p>
              </div>
              <Switch
                checked={settings.securityAlerts}
                onCheckedChange={(checked) => setSettings({ ...settings, securityAlerts: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end sticky bottom-0 py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <Button onClick={handleSave} className="w-full sm:w-auto h-11 md:h-10">
          <Save className="h-4 w-4 mr-2" />
          Save Security Settings
        </Button>
      </div>
    </div>
  );
}
