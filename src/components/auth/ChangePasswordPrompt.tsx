import Box from "@mui/material/Box";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import GppMaybeIcon from "@mui/icons-material/GppMaybe";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { updatePassword } from "@/lib/auth/authService";
import { markPasswordChanged } from "@/lib/api/profile";

export function ChangePasswordPrompt() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChanging, setIsChanging] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please ensure both password fields are identical",
        variant: "destructive"
      });
      return;
    }

    // Validate password strength
    if (newPassword.length < 10) {
      toast({
        title: "Weak Password",
        description: "Password must be at least 10 characters long",
        variant: "destructive"
      });
      return;
    }

    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) ||
        !/\d/.test(newPassword) || !/[!@#$%^&*(),.?":{}|<>]/.test(newPassword)) {
      toast({
        title: "Weak Password",
        description: "Password must contain uppercase, lowercase, number, and special character",
        variant: "destructive"
      });
      return;
    }

    setIsChanging(true);

    try {
      // Update password
      await updatePassword(newPassword);

      // Update profile to mark password as changed
      await markPasswordChanged();

      // SECURITY: Explicit password memory clearing (defense in depth)
      setNewPassword("");
      setConfirmPassword("");

      toast({
        title: "Password Changed Successfully",
        description: "You can now access your account"
      });

      navigate("/dashboard");
    } catch (error: unknown) {
      toast({
        title: "Error Changing Password",
        description: (error instanceof Error ? error.message : String(error)) || "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsChanging(false);
      // SECURITY: Clear passwords on error too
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
          <Box component="form" onSubmit={handleChangePassword} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                Must be at least 10 characters with uppercase, lowercase, number, and special character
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
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              )}
              Change Password
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
