import { useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import InfoIcon from '@mui/icons-material/Info';
import SecurityIcon from '@mui/icons-material/Security';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { useToast } from '@/hooks/useToast';
import { useMFA } from '@/hooks/useMFA';
import { supabase } from '@/lib/auth/supabase-client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { OnboardingStepProps } from '@/types/onboarding';
import { identityPasswordSchema, type PasswordForm } from './identity-password-schema';
import { MFAEnrollmentCompletion } from './MFAEnrollmentCompletion';
import type { MFAMethod } from '@/lib/api/sessions';
import { useIdentityPasskey } from './useIdentityPasskey';
import { IdentityStepWebSession } from './IdentityStepWebSession';
import { isBffWebSessionMode } from '@/lib/auth/web-session/mode';

function LegacyIdentityStep({ onNext }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authMethod, setAuthMethod] = useState<'password' | 'passkey'>('password');
  const [pendingMFA, setPendingMFA] = useState<MFAMethod | null>(null);
  const { toast } = useToast();
  const { setupMFAAsync, verifyMFAAsync, removeMFAAsync, isVerifying, isRemoving } = useMFA();
  const { setupPasskey, isSettingUpPasskey, isPasskeySupported } = useIdentityPasskey(onNext);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(identityPasswordSchema),
    defaultValues: {
      enableMFA: false,
    },
  });

  const enableMFA = watch('enableMFA');

  const onSubmit = async (data: PasswordForm) => {
    setIsSaving(true);
    try {
      // Rotate the (possibly temporary) password to the user's chosen one.
      const { error } = await supabase.auth.updateUser({ password: data.password });
      if (error) throw error;
      // Enroll real MFA now instead of pretending it happens "later".
      if (data.enableMFA) {
        const enrollment = await setupMFAAsync({ method: 'totp' });
        if (!enrollment.secret || !enrollment.qrCode || !enrollment.backupCodes?.length) {
          throw new Error('MFA enrollment response was incomplete');
        }
        setPendingMFA(enrollment);
        return;
      }

      toast({
        title: 'Success',
        description: 'Password set successfully',
      });
      onNext();
    } catch (error: unknown) {
      toast({
        title: 'Error',
        description:
          (error instanceof Error ? error.message : String(error)) ||
          'Failed to set up authentication',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (pendingMFA) {
    return (
      <MFAEnrollmentCompletion
        enrollment={pendingMFA}
        busy={isVerifying || isRemoving}
        onVerify={async (code) => {
          await verifyMFAAsync({ id: pendingMFA.id, code });
          onNext();
        }}
        onCancel={async () => {
          await removeMFAAsync(pendingMFA.id);
          setPendingMFA(null);
        }}
      />
    );
  }

  return (
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Secure Your Account</CardTitle>
        <CardDescription>
          Set up your password and optional multi-factor authentication
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={authMethod} onValueChange={(v) => setAuthMethod(v as 'password' | 'passkey')}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="passkey">Passkey</TabsTrigger>
          </TabsList>

          <TabsContent value="password" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box
              component="form"
              onSubmit={(e) => { void handleSubmit(onSubmit)(e); }}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            >
              <Alert>
                <InfoIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription sx={{ fontSize: '0.75rem' }}>
                  Password must be at least 12 characters with uppercase, lowercase, a number, and a
                  special character
                </AlertDescription>
              </Alert>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="password">Password *</Label>
                <Box sx={{ position: 'relative' }}>
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    aria-invalid={!!errors.password}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    sx={{ position: 'absolute', right: 0, top: 0 }}
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                  type={showPassword ? 'text' : 'password'}
                  {...register('confirmPassword')}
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
                  <Box
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                  >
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
                      onCheckedChange={(checked) => setValue('enableMFA', checked)}
                    />
                  </Box>
                </CardContent>
              </Card>

              {enableMFA && (
                <Alert>
                  <SecurityIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription sx={{ fontSize: '0.75rem' }}>
                    You will save recovery codes and verify your authenticator before continuing.
                  </AlertDescription>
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
              onClick={() => { void setupPasskey(); }}
              disabled={isSettingUpPasskey || !isPasskeySupported}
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

            <Box
              component="p"
              sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}
            >
              Requires compatible device with biometric authentication
            </Box>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

/** A web session has no password rotation, second-factor or passkey ceremony here (INV-SEC-030). */
export function IdentityStep(props: OnboardingStepProps) {
  return isBffWebSessionMode() ? <IdentityStepWebSession {...props} /> : <LegacyIdentityStep {...props} />;
}
