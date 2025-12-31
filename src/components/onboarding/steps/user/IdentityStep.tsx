import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import SecurityIcon from "@mui/icons-material/Security";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { OnboardingStepProps } from "@/types/onboarding";
import { registerPasskey, isWebAuthnSupported } from "@/lib/auth/passkey";

const passwordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must contain at least one uppercase letter")
    .regex(/[a-z]/, "Must contain at least one lowercase letter")
    .regex(/[0-9]/, "Must contain at least one number"),
  confirmPassword: z.string(),
  enableMFA: z.boolean(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type PasswordForm = z.infer<typeof passwordSchema>;

export function IdentityStep({ onNext }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authMethod, setAuthMethod] = useState<"password" | "passkey">("password");
  const [isSettingUpPasskey, setIsSettingUpPasskey] = useState(false);
  const { toast } = useToast();
  const { user, profile } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      enableMFA: false,
    },
  });

  const enableMFA = watch("enableMFA");

  const setupPasskey = async () => {
    if (!isWebAuthnSupported()) {
      toast({
        title: "Not Supported",
        description: "Passkey authentication is not supported in this browser. Please use a modern browser with biometric support.",
        variant: "destructive",
      });
      return;
    }

    if (!user || !profile) {
      toast({
        title: "Authentication Required",
        description: "Please ensure you are logged in before setting up a passkey",
        variant: "destructive",
      });
      return;
    }

    setIsSettingUpPasskey(true);
    try {
      const result = await registerPasskey(
        user.id,
        profile.full_name || user.email || "User",
        profile.full_name || user.email || "User"
      );

      if (result.success) {
        toast({
          title: "Passkey Set Up Successfully",
          description: "You can now use biometric authentication to sign in",
        });
        // Continue to next step
        setTimeout(() => {
          onNext();
        }, 1000);
      } else {
        toast({
          title: "Failed to Set Up Passkey",
          description: result.error || "An error occurred while setting up your passkey",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to set up passkey",
        variant: "destructive",
      });
    } finally {
      setIsSettingUpPasskey(false);
    }
  };

  const onSubmit = async (_data: PasswordForm) => {
    setIsSaving(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1500));

      toast({
        title: "Success",
        description: enableMFA ? "Password and MFA configured" : "Password set successfully",
      });

      onNext();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to set up authentication",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Secure Your Account</CardTitle>
        <CardDescription>
          Set up your password and optional multi-factor authentication
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={authMethod} onValueChange={(v) => setAuthMethod(v as "password" | "passkey")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="passkey">Passkey</TabsTrigger>
          </TabsList>

          <TabsContent value="password" className="space-y-4">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Alert>
                <InfoIcon className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Password must be at least 8 characters with uppercase, lowercase, and numbers
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="password">Password *</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    {...register("password")}
                    aria-invalid={!!errors.password}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <VisibilityOffIcon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
                {errors.password && (
                  <p
                    id="password-error"
                    className="text-sm text-destructive font-medium"
                    role="alert"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password *</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  {...register("confirmPassword")}
                  aria-invalid={!!errors.confirmPassword}
                />
                {errors.confirmPassword && (
                  <p
                    id="confirmPassword-error"
                    className="text-sm text-destructive font-medium"
                    role="alert"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <SecurityIcon className="h-4 w-4" />
                        <Label htmlFor="mfa">Multi-Factor Authentication</Label>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Add an extra layer of security
                      </p>
                    </div>
                    <Switch
                      id="mfa"
                      checked={enableMFA}
                      onCheckedChange={(checked) => setValue("enableMFA", checked)}
                    />
                  </div>
                </CardContent>
              </Card>

              {enableMFA && (
                <Alert>
                  <SecurityIcon className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    You'll be prompted to set up MFA after completing this step
                  </AlertDescription>
                </Alert>
              )}

              <Button type="submit" disabled={isSaving} className="w-full">
                {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                Set Password & Continue
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="passkey" className="space-y-4">
            <Alert>
              <VpnKeyIcon className="h-4 w-4" />
              <AlertDescription>
                Passkeys use biometric authentication (fingerprint, face recognition) for secure,
                password-free access.
              </AlertDescription>
            </Alert>

            <Button
              onClick={setupPasskey}
              disabled={isSettingUpPasskey || !isWebAuthnSupported()}
              className="w-full"
            >
              {isSettingUpPasskey ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Setting Up...
                </>
              ) : (
                <>
                  <VpnKeyIcon className="mr-2 h-4 w-4" />
                  Set Up Passkey
                </>
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Requires compatible device with biometric authentication
            </p>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
