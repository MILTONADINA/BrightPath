/**
 * Passkey setup during onboarding — FR-010 / FR-016 / US-05.7 (O-05-1).
 *
 * Passkeys are a disabled ceremony in release 1: no accepted security
 * decision selects a passkey ceremony and no profile enables it. This hook
 * makes no WebAuthn or provider call, reports the ceremony as unavailable so
 * no passkey control renders, and `setupPasskey` throws the one generic
 * AUTH_OPERATION_DISABLED error.
 */
import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';

export const PASSKEY_CEREMONY_AVAILABLE = false as const;

export function useIdentityPasskey(_onNext: () => void) {
  const setupPasskey = async (): Promise<never> => {
    throw new Error(AUTH_OPERATION_DISABLED);
  };
  return {
    setupPasskey,
    isSettingUpPasskey: false,
    isPasskeySupported: false,
    passkeyAvailable: PASSKEY_CEREMONY_AVAILABLE,
  };
}
