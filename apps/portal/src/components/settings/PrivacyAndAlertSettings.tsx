/**
 * Privacy Settings and Security Alerts Cards
 * Extracted from SecuritySettings.tsx
 */

import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Box } from "@mui/material";

export interface PrivacyAlertState {
  profileVisibility: 'private' | 'school' | 'public';
  dataSharing: boolean;
  analyticsTracking: boolean;
  loginAlerts: boolean;
  passwordChangeAlerts: boolean;
  securityAlerts: boolean;
}

interface PrivacySettingsProps {
  settings: PrivacyAlertState;
  onChange: (updates: Partial<PrivacyAlertState>) => void;
}

export function PrivacySettings({ settings, onChange }: PrivacySettingsProps) {
  return (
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
              onValueChange={(value) => onChange({ profileVisibility: value as 'private' | 'school' | 'public' })}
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
              onCheckedChange={(checked) => onChange({ dataSharing: checked })}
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
              onCheckedChange={(checked) => onChange({ analyticsTracking: checked })}
            />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function SecurityAlertSettings({ settings, onChange }: PrivacySettingsProps) {
  return (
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
              onCheckedChange={(checked) => onChange({ loginAlerts: checked })}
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
              onCheckedChange={(checked) => onChange({ passwordChangeAlerts: checked })}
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
              onCheckedChange={(checked) => onChange({ securityAlerts: checked })}
            />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
