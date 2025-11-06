/**
 * Accept Invitation Page
 * Phase 1: First-time user setup from invitation
 */

import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { getInvitationByToken, acceptInvitation, type Invitation } from "@/lib/auth/invitations";
import { useToast } from "@/hooks/use-toast";

const acceptSchema = z.object({
  temp_password: z.string().min(1, "Temporary password is required"),
  new_password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  confirm_password: z.string(),
}).refine((data) => data.new_password === data.confirm_password, {
  message: "Passwords don't match",
  path: ["confirm_password"],
});

type AcceptFormData = z.infer<typeof acceptSchema>;

export default function AcceptInvite() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const token = searchParams.get('token');

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<AcceptFormData>({
    resolver: zodResolver(acceptSchema),
  });

  const newPassword = watch("new_password");

  useEffect(() => {
    if (!token) {
      setError("Invalid invitation link");
      setIsLoading(false);
      return;
    }

    loadInvitation();
  }, [token]);

  const loadInvitation = async () => {
    if (!token) return;

    setIsLoading(true);
    try {
      const invite = await getInvitationByToken(token);

      if (!invite) {
        setError("Invitation not found or has expired");
      } else {
        setInvitation(invite);
      }
    } catch (err: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Load invitation error:", err);
      setError(err.message || "Failed to load invitation");
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: AcceptFormData) => {
    if (!token) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await acceptInvitation(
        token,
        data.temp_password,
        data.new_password
      );

      if (!result.success) {
        throw new Error(result.error || "Failed to accept invitation");
      }

      toast({
        title: "Welcome!",
        description: "Your account has been created successfully",
      });

      // Redirect to login
      setTimeout(() => {
        navigate("/auth");
      }, 1500);
    } catch (err: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Accept invitation error:", err);
      setError(err.message || "Failed to create account");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-8 sm:p-6">
        <Card className="w-full max-w-md shadow-lg">
          <CardContent className="pt-10 sm:pt-8 flex flex-col items-center gap-6 sm:gap-4">
            <Loader2 className="h-14 w-14 sm:h-10 sm:w-10 animate-spin text-primary" />
            <p className="text-xl sm:text-base text-muted-foreground">Loading invitation...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-8 sm:p-6">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="px-8 sm:px-6 pt-10 sm:pt-8">
            <div className="flex items-center gap-4 sm:gap-2 text-destructive">
              <XCircle className="h-9 w-9 sm:h-6 sm:w-6" />
              <CardTitle className="text-3xl sm:text-xl">Invalid Invitation</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-6 sm:space-y-4 px-8 sm:px-6 pb-10 sm:pb-8">
            <Alert variant="destructive">
              <AlertDescription className="text-lg sm:text-base">{error}</AlertDescription>
            </Alert>
            <Button onClick={() => navigate("/auth")} className="w-full text-xl sm:text-base touch-manipulation">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-6 sm:p-6">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="px-6 sm:px-6 pt-8 sm:pt-8">
          <div className="flex items-center gap-3 sm:gap-3">
            <CheckCircle2 className="h-7 w-7 sm:h-6 sm:w-6 text-primary" />
            <CardTitle className="text-2xl sm:text-xl">Accept Invitation</CardTitle>
          </div>
          <CardDescription className="text-base sm:text-base mt-3 sm:mt-2">
            Complete your account setup to get started
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 sm:px-6 pb-8 sm:pb-8">
          {invitation && (
            <div className="mb-6 sm:mb-6 p-5 sm:p-4 bg-muted rounded-lg space-y-3 sm:space-y-2">
              <div className="flex flex-wrap items-center gap-2 sm:gap-1">
                <span className="text-sm sm:text-sm font-medium">Username:</span>
                <span className="text-sm sm:text-sm font-mono break-all">{invitation.username}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-1">
                <span className="text-sm sm:text-sm font-medium">Display Name:</span>
                <span className="text-sm sm:text-sm break-words">{invitation.display_name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-1">
                <span className="text-sm sm:text-sm font-medium">Role:</span>
                <span className="text-sm sm:text-sm capitalize">{invitation.role.replace('_', ' ')}</span>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 sm:space-y-5">
            {error && (
              <Alert variant="destructive">
                <AlertDescription className="text-base sm:text-base">{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2.5 sm:space-y-2">
              <Label htmlFor="temp_password" className="text-base sm:text-base">
                Temporary Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="temp_password"
                type="password"
                {...register("temp_password")}
                placeholder="Enter the temporary password you received"
                disabled={isSubmitting}
                className="text-lg sm:text-base touch-manipulation"
              />
              {errors.temp_password && (
                <p className="text-sm sm:text-sm text-destructive">{errors.temp_password.message}</p>
              )}
              <p className="text-sm sm:text-sm text-muted-foreground">
                This was provided to you by your administrator
              </p>
            </div>

            <div className="space-y-2.5 sm:space-y-2">
              <Label htmlFor="new_password" className="text-base sm:text-base">
                New Password <span className="text-destructive">*</span>
              </Label>
              <PasswordInput
                id="new_password"
                value={newPassword || ""}
                onChange={(value) => {
                  const event = { target: { value } };
                  register("new_password").onChange(event);
                }}
                placeholder="Create a strong password"
                showStrength
              />
              {errors.new_password && (
                <p className="text-sm sm:text-sm text-destructive">{errors.new_password.message}</p>
              )}
            </div>

            <div className="space-y-2.5 sm:space-y-2">
              <Label htmlFor="confirm_password" className="text-base sm:text-base">
                Confirm Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="confirm_password"
                type="password"
                {...register("confirm_password")}
                placeholder="Re-enter your new password"
                disabled={isSubmitting}
                className="text-lg sm:text-base touch-manipulation"
              />
              {errors.confirm_password && (
                <p className="text-sm sm:text-sm text-destructive">{errors.confirm_password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full text-lg sm:text-base touch-manipulation" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />}
              Create Account
            </Button>
          </form>

          <div className="mt-6 sm:mt-6 text-center space-y-2">
            <p className="text-sm sm:text-sm text-muted-foreground">
              After creating your account, you can:
            </p>
            <ul className="text-xs sm:text-xs text-muted-foreground space-y-1">
              <li>✓ Login with your username and password</li>
              <li>✓ Add your email for email-based login (optional)</li>
              <li>✓ Update your profile information</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
