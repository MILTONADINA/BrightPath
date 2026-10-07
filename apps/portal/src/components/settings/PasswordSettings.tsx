/**
 * Password Settings Card
 * Extracted from SecuritySettings.tsx
 */

import { useState } from "react";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/lib/services/authService";
import { CeremonyFailureError } from "@/lib/auth/web-session/ceremony-copy";
import { toast } from "sonner";
import { Box } from "@mui/material";
import { strongPasswordSchema } from "@/lib/auth/password-schema";

export function PasswordSettings() {
  const [passwordSettings, setPasswordSettings] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const handlePasswordChange = async () => {
    if (!passwordSettings.currentPassword) {
      toast.error("Current password is required");
      return;
    }

    if (passwordSettings.newPassword !== passwordSettings.confirmPassword) {
      toast.error("Passwords do not match!");
      return;
    }

    const passwordResult = strongPasswordSchema.safeParse(passwordSettings.newPassword);
    if (!passwordResult.success) {
      toast.error(passwordResult.error.issues[0]?.message ?? "Password does not meet policy");
      return;
    }

    try {
      await changePassword(
        passwordSettings.currentPassword,
        passwordSettings.newPassword,
      );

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
      toast.error(
        error instanceof CeremonyFailureError ? error.message : "Failed to change password",
      );
    }
  };

  return (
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
                required
                onChange={(e) => setPasswordSettings({ ...passwordSettings, currentPassword: e.target.value })}
                sx={{ minHeight: { md: '40px' }, pr: 5 }}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={showPasswords.current ? "Hide password" : "Show password"}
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
                aria-label={showPasswords.new ? "Hide password" : "Show password"}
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
                aria-label={showPasswords.confirm ? "Hide password" : "Show password"}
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
  );
}
