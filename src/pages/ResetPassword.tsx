import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client.ts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, GraduationCap } from "lucide-react";
import { PasswordInput } from "@/components/auth/PasswordInput";

export default function ResetPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);

  useEffect(() => {
    // Check if we have a valid recovery session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setIsValidSession(true);
      } else {
        toast({
          title: "Invalid Reset Link",
          description: "This password reset link is invalid or has expired",
          variant: "destructive"
        });
        navigate("/auth");
      }
    });
  }, [navigate, toast]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // Validate passwords match
      if (newPassword !== confirmPassword) {
        toast({
          title: "Passwords Don't Match",
          description: "Please ensure both password fields are identical",
          variant: "destructive"
        });
        return;
      }

      // Enforce strong password policy
      const passwordErrors: string[] = [];
      const passwordChecks = {
        length: newPassword.length >= 10,
        uppercase: /[A-Z]/.test(newPassword),
        lowercase: /[a-z]/.test(newPassword),
        number: /\d/.test(newPassword),
        special: /[!@#$%^&*(),.?":{}|<>]/.test(newPassword)
      };

      if (!passwordChecks.length) {
        passwordErrors.push('✗ At least 10 characters');
      }
      if (!passwordChecks.uppercase) {
        passwordErrors.push('✗ One uppercase letter (A-Z)');
      }
      if (!passwordChecks.lowercase) {
        passwordErrors.push('✗ One lowercase letter (a-z)');
      }
      if (!passwordChecks.number) {
        passwordErrors.push('✗ One number (0-9)');
      }
      if (!passwordChecks.special) {
        passwordErrors.push('✗ One special character (!@#$%^&*)');
      }

      if (passwordErrors.length > 0) {
        toast({
          title: "Password Requirements Not Met",
          description: passwordErrors.join('\n'),
          variant: "destructive"
        });
        return;
      }

      // Update password
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      toast({
        title: "Password Reset Successful",
        description: "You can now sign in with your new password"
      });

      navigate("/auth");
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to reset password",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isValidSession) {
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-6 sm:p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3 sm:space-y-2 text-center">
          <div className="mx-auto w-16 h-16 sm:w-12 sm:h-12 bg-primary/10 rounded-full flex items-center justify-center mb-3 sm:mb-2">
            <GraduationCap className="h-8 w-8 sm:h-6 sm:w-6 text-primary" />
          </div>
          <CardTitle className="text-4xl sm:text-2xl">Reset Your Password</CardTitle>
          <CardDescription className="text-lg sm:text-base">
            Enter your new password below
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleResetPassword} className="space-y-6 sm:space-y-4">
            <div className="space-y-3 sm:space-y-2">
              <Label htmlFor="new-password" className="text-base sm:text-sm">New Password</Label>
              <PasswordInput 
                id="new-password" 
                placeholder="Enter new password" 
                value={newPassword} 
                onChange={setNewPassword} 
                required 
                showStrength={true}
              />
              <div className="text-sm sm:text-xs space-y-2 sm:space-y-1 text-muted-foreground">
                <p className="font-medium">Password must contain:</p>
                <ul className="space-y-1 sm:space-y-0.5 ml-4 list-disc">
                  <li>At least 10 characters</li>
                  <li>One uppercase letter (A-Z)</li>
                  <li>One lowercase letter (a-z)</li>
                  <li>One number (0-9)</li>
                  <li>One special character (!@#$%^&*)</li>
                </ul>
              </div>
            </div>

            <div className="space-y-3 sm:space-y-2">
              <Label htmlFor="confirm-password" className="text-base sm:text-sm">Confirm Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Re-enter your password" 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                required
                className="text-lg sm:text-base min-h-[56px] sm:min-h-[44px]"
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="text-sm sm:text-xs text-destructive">
                  Passwords do not match
                </p>
              )}
            </div>

            <Button type="submit" className="w-full touch-manipulation min-h-[56px] sm:min-h-[44px] text-lg sm:text-base" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4 animate-spin" />}
              Reset Password
            </Button>

            <div className="text-center">
              <Button 
                type="button" 
                variant="link" 
                className="text-base sm:text-sm touch-manipulation" 
                onClick={() => navigate("/auth")}
              >
                Back to login
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
