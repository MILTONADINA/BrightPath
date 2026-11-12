import { ceremonyUnavailable } from './ceremony-errors.helper';
import type { ProviderCeremony } from './ceremony-catalogue';
import type { BffProviderCredentials } from '../bff-session-crypto.helper';

/**
 * Feature 42 provider port for the ceremonies in this directory.
 *
 * The existing BffProviderExchange (bff-provider-exchange.helper.ts) exposes
 * only the password and refresh-token grants. Recovery, setup, TOTP and link
 * delivery need further provider operations, so they are declared here as an
 * adapter interface and the ONLY shipped implementation is the disabled
 * adapter below: no live key, no network call, every method answers the
 * generic 503. Binding a real (sandbox, then provider) adapter is an
 * integration step recorded as an open question; it must follow the same
 * rules as BffProviderExchange (no SDK session state, redirects disabled,
 * bounded bodies, no provider payload or error ever propagated).
 */
export interface WebCeremonyProviderPort {
  /** Set a new password for a verified identity (recovery/setup completion). */
  setPassword(userId: string, newPassword: string): Promise<void>;
  /** Confirm the current password of a verified identity; no session kept. */
  verifyPassword(userId: string, password: string): Promise<boolean>;
  /** Deliver a single-use ceremony link to the identity's own address. */
  deliverLink(
    userId: string,
    purpose: 'RECOVERY' | 'SETUP',
    url: string,
  ): Promise<void>;
  /** Start a provider TOTP enrolment; the secret stays with the provider. */
  enrollTotp(userId: string): Promise<{ factorId: string; otpauthUri: string }>;
  /** Verify one TOTP code against one provider factor. */
  verifyTotp(userId: string, factorId: string, code: string): Promise<boolean>;
  /** Remove a provider factor (after an authorized replacement). */
  removeFactor(userId: string, factorId: string): Promise<void>;
}

/**
 * Provider start/callback adapter for OAuth, passkey, magic link and OTP.
 * No implementation exists: OWNER-IDENTITY-001 keeps these ceremonies
 * disabled, so the flow answers the disabled-operation response before any
 * method here could be reached.
 */
export interface ProviderCeremonyAdapter {
  authorizeUrl(input: {
    ceremony: ProviderCeremony;
    state: string;
    codeChallenge: string;
    redirect: string;
  }): string;
  exchangeCode(input: {
    ceremony: ProviderCeremony;
    code: string;
    verifier: string;
    redirect: string;
  }): Promise<BffProviderCredentials>;
}

export const WEB_CEREMONY_PROVIDER = 'WEB_CEREMONY_PROVIDER';

/** Default adapter. Deny by default: nothing is sent anywhere. */
export class DisabledWebCeremonyProvider implements WebCeremonyProviderPort {
  setPassword(): Promise<void> {
    return Promise.reject(ceremonyUnavailable());
  }
  verifyPassword(): Promise<boolean> {
    return Promise.reject(ceremonyUnavailable());
  }
  deliverLink(): Promise<void> {
    return Promise.reject(ceremonyUnavailable());
  }
  enrollTotp(): Promise<{ factorId: string; otpauthUri: string }> {
    return Promise.reject(ceremonyUnavailable());
  }
  verifyTotp(): Promise<boolean> {
    return Promise.reject(ceremonyUnavailable());
  }
  removeFactor(): Promise<void> {
    return Promise.reject(ceremonyUnavailable());
  }
}
