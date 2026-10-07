import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CeremonyUnavailableNotice } from '@/components/auth/CeremonyUnavailable';
import type { OnboardingStepProps } from '@/types/onboarding';

/**
 * INV-SEC-030: the identity step of onboarding in a web session. The person
 * already chose their password through the single-use setup or invitation link,
 * and starting a second factor or a passkey is refused for a web session, so
 * the step explains both and lets onboarding continue.
 */
export function IdentityStepWebSession({ onNext }: OnboardingStepProps) {
  return (
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Secure Your Account</CardTitle>
        <CardDescription>Your password was chosen when you activated this account.</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <CeremonyUnavailableNotice ceremony="mfa" />
        <CeremonyUnavailableNotice ceremony="passkey" />
        <Button onClick={onNext} sx={{ alignSelf: 'flex-end' }}>
          Continue
        </Button>
      </CardContent>
    </Card>
  );
}
