import Box from "@mui/material/Box";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import GppMaybeIcon from "@mui/icons-material/GppMaybe";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { markPasswordChanged } from "@/lib/api/profile";
import { strongPasswordSchema } from "@/lib/auth/password-schema";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { changeWebSessionPassword } from "@/lib/auth/web-session/password-change";

interface ChangePasswordPromptProps {
  onPasswordChanged: () => void;
}

export function ChangePasswordPrompt({
  onPasswordChanged,
}: ChangePasswordPromptProps) {
  const { toast } = useToast();
  // INV-SEC-030: a web session proves the temporary password to one NestJS
  // transition, which replaces the session; legacy mode keeps the old route.
  const webSession = isBffWebSessionMode();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChanging, setIsChanging] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (webSession && !currentPassword) {
      toast({
        title: "Current Password Required",
        description: "Enter the temporary password you signed in with",
        variant: "destructive"
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please ensure both password fields are identical",
        variant: "destructive"
      });
      return;
    }

    const passwordResult = strongPasswordSchema.safeParse(newPassword);
    if (!passwordResult.success) {
      toast({
        title: "Weak Password",
        description: passwordResult.error.issues[0]?.message ?? "Password does not meet policy",
        variant: "destructive"
      });
      return;
    }

    setIsChanging(true);

    try {
      // The backend atomically applies the Auth password, replaces or preserves
      // this session, terminates other sessions, and clears the forced-change flag.
      let signedOut = false;
      if (webSession) ({ signedOut } = await changeWebSessionPassword(currentPassword, newPassword));
      else await markPasswordChanged(newPassword);

      // SECURITY: Explicit password memory clearing (defense in depth)
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      toast(
        signedOut
          ? { title: "Password Changed", description: "Sign in with your new password" }
          : { title: "Password Changed Successfully", description: "You can now access your account" }
      );

      if (!signedOut) onPasswordChanged();
    } catch (error: unknown) {
      toast({
        title: "Error Changing Password",
        description: (error instanceof Error ? error.message : String(error)) || "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsChanging(false);
      // SECURITY: Clear passwords on error too
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 2, bgcolor: 'action.hover' }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, textAlign: 'center' }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <GppMaybeIcon sx={{ height: 48, width: 48, color: 'warning.main' }} />
          </Box>
          <CardTitle sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Change Your Password</CardTitle>
          <CardDescription>
            For security, you must change your temporary password before continuing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="form" onSubmit={(e) => { void handleChangePassword(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {webSession && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="current-password">Current (Temporary) Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="The password you just signed in with"
                  required
                />
              </Box>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={setNewPassword}
                placeholder="Enter your new password"
                required
                label="New Password"
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Must be at least 12 characters with uppercase, lowercase, number, and special character
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <PasswordInput
                id="confirm-password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Confirm your new password"
                required
                showMatchIndicator={true}
                matchValue={newPassword}
                label="Confirm New Password"
              />
            </Box>
            <Button
              type="submit"
              sx={{ width: '100%' }}
              disabled={isChanging}
            >
              {isChanging && (
                <CircularProgress size={16} sx={{ mr: 1 }} />
              )}
              Change Password
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
