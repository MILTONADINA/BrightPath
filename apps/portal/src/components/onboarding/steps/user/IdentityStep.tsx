import { useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import SecurityIcon from "@mui/icons-material/Security";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { useMFA } from "@/hooks/useMFA";
import { supabase } from "@/integrations/supabase/client";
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
  password: z.string().min(12, "Password must be at least 12 characters")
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
  const { setupMFAAsync } = useMFA();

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

  const onSubmit = async (data: PasswordForm) => {
    setIsSaving(true);
    try {
      // Rotate the (possibly temporary) password to the user's chosen one.
      const { error } = await supabase.auth.updateUser({ password: data.password });
      if (error) throw error;
      // Enroll real MFA now instead of pretending it happens "later".
      if (data.enableMFA) await setupMFAAsync({ method: "totp" });

      toast({
        title: "Success",
        description: data.enableMFA
          ? "Password updated. Finish MFA setup in security settings."
          : "Password set successfully",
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
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Secure Your Account</CardTitle>
        <CardDescription>
          Set up your password and optional multi-factor authentication
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={authMethod} onValueChange={(v) => setAuthMethod(v as "password" | "passkey")}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="passkey">Passkey</TabsTrigger>
          </TabsList>

          <TabsContent value="password" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert>
                <InfoIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription sx={{ fontSize: '0.75rem' }}>
                  Password must be at least 12 characters with uppercase, lowercase, and numbers
                </AlertDescription>
              </Alert>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="password">Password *</Label>
                <Box sx={{ position: 'relative' }}>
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
                    sx={{ position: 'absolute', right: 0, top: 0 }}
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <VisibilityOffIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    ) : (
                      <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    )}
                  </Button>
                </Box>
                {errors.password && (
                  <Box
                    component="p"
                    id="password-error"
                    sx={{ fontSize: '0.875rem', color: 'error.main', fontWeight: 500 }}
                    role="alert"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {errors.password.message}
                  </Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="confirmPassword">Confirm Password *</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  {...register("confirmPassword")}
                  aria-invalid={!!errors.confirmPassword}
                />
                {errors.confirmPassword && (
                  <Box
                    component="p"
                    id="confirmPassword-error"
                    sx={{ fontSize: '0.875rem', color: 'error.main', fontWeight: 500 }}
                    role="alert"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {errors.confirmPassword.message}
                  </Box>
                )}
              </Box>

              <Card>
                <CardContent sx={{ pt: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <SecurityIcon sx={{ height: 16, width: 16 }} />
                        <Label htmlFor="mfa">Multi-Factor Authentication</Label>
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Add an extra layer of security
                      </Box>
                    </Box>
                    <Switch
                      id="mfa"
                      checked={enableMFA}
                      onCheckedChange={(checked) => setValue("enableMFA", checked)}
                    />
                  </Box>
                </CardContent>
              </Card>

              {enableMFA && (
                <Alert>
                  <SecurityIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription sx={{ fontSize: '0.75rem' }}>An authenticator (TOTP) method will be enrolled now; verify it from your security settings to activate it.</AlertDescription>
                </Alert>
              )}

              <Button type="submit" disabled={isSaving} sx={{ width: '100%' }}>
                {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
                Set Password &amp; Continue
              </Button>
            </Box>
          </TabsContent>

          <TabsContent value="passkey" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <VpnKeyIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Passkeys use biometric authentication (fingerprint, face recognition) for secure,
                password-free access.
              </AlertDescription>
            </Alert>

            <Button
              onClick={setupPasskey}
              disabled={isSettingUpPasskey || !isWebAuthnSupported()}
              sx={{ width: '100%' }}
            >
              {isSettingUpPasskey ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Setting Up...
                </>
              ) : (
                <>
                  <VpnKeyIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Set Up Passkey
                </>
              )}
            </Button>

            <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}>
              Requires compatible device with biometric authentication
            </Box>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
