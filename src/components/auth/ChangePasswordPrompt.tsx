import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import GppMaybeIcon from "@mui/icons-material/GppMaybe";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";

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
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      // Update profile to mark password as changed
      const userData = await supabase.auth.getUser();
      if (!userData.data.user?.id) throw new Error("User not found");

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          must_change_password: false,
          password_changed_at: new Date().toISOString()
        })
        .eq('id', userData.data.user.id);

      if (profileError) throw profileError;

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
    <div className="flex min-h-screen items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <GppMaybeIcon className="h-12 w-12 text-warning" />
          </div>
          <CardTitle className="text-2xl font-bold">Change Your Password</CardTitle>
          <CardDescription>
            For security, you must change your temporary password before continuing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-2">
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={setNewPassword}
                placeholder="Enter your new password"
                required
                label="New Password"
              />
              <p className="text-xs text-muted-foreground">
                Must be at least 10 characters with uppercase, lowercase, number, and special character
              </p>
            </div>
            <div className="space-y-2">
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
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isChanging}
            >
              {isChanging && (
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              )}
              Change Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
