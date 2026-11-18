/**
 * MFA set-up block embedded in security pages.
 *
 * Provider-owned TOTP only, through the NestJS BFF (FR-004, US-05.4, FR-011).
 * The former SMS and email options are removed: a weaker factor is never
 * offered (BP-BLUEPRINT-0149). No BrightPath verifier or backup codes remain.
 */
import { ProviderMfaCeremony, type ProviderMfaCeremonyProps } from '@/components/auth-ceremonies/mfa';

export function MFASetup(props: Pick<ProviderMfaCeremonyProps, 'onComplete'> = {}) {
  return <ProviderMfaCeremony embedded onComplete={props.onComplete} />;
}
