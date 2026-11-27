/**
 * Onboarding step: finish two-step sign-in with the provider-owned TOTP
 * ceremony through the NestJS BFF (FR-004, US-05.4, FR-011).
 *
 * The former flow rendered a BrightPath-generated secret, QR and backup
 * codes from the legacy per-user MFA routes; those routes are denied and BrightPath
 * runs no verifier, so this step now hosts the provider ceremony itself and
 * shows no backup codes.
 */
import Box from '@mui/material/Box';
import { ProviderMfaCeremony } from '@/components/auth-ceremonies/mfa';

interface Props {
  /** Called once both authenticators are verified. */
  onComplete?: () => void;
}

export function MFAEnrollmentCompletion({ onComplete }: Props) {
  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <ProviderMfaCeremony embedded onComplete={onComplete} />
    </Box>
  );
}
