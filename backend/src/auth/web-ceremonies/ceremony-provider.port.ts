import type { Prisma } from '@prisma/client';
import type { CeremonyContext } from './ceremony-context.helper';
import { ceremonyUnavailable } from './ceremony-errors.helper';
import type { ProviderCeremony } from './ceremony-catalogue';
import type { BffProviderCredentials } from '../bff-session-crypto.helper';

/**
 * Backend-only provider adapter boundary. Production binds
 * GoTrueCeremonyProvider (recovery/setup links plus session-bound TOTP);
 * provider-start ceremonies retain the disabled implementation. No SDK session
 * state or provider errors cross this boundary; no BrightPath-owned seed or
 * code verifier exists here.
 */
export interface WebCeremonyProviderPort {
  /** Set a new password for a verified identity (recovery/setup completion). */
  setPassword(userId: string, newPassword: string): Promise<void>;
  /** Confirm the current password of a verified identity; no session kept. */
  verifyPassword(userId: string, password: string): Promise<boolean>;
  /**
   * Deliver a single-use ceremony link to the identity's own address. The
   * durable `bff_ceremony_links` id of exactly this link travels with it: it is
   * the issuance anchor the system-email resolver reloads, never a transport
   * or caller-supplied identity.
   */
  deliverLink(
    userId: string,
    purpose: 'RECOVERY' | 'SETUP',
    url: string,
    issuanceId: string,
  ): Promise<void>;
  /** Start a provider TOTP enrolment; the secret stays with the provider. */
  enrollTotp(
    userId: string,
    ctx?: CeremonyContext,
  ): Promise<{ factorId: string; otpauthUri: string }>;
  /** Verify one TOTP code against one provider factor. */
  verifyTotp(userId: string, factorId: string, code: string): Promise<boolean>;
  /** Session-bound GoTrue verification and fenced assurance write. */
  assure?(
    ctx: CeremonyContext,
    factorId: string,
    code: string,
    password?: string,
    consumeProof?: (tx: Prisma.TransactionClient) => Promise<boolean>,
  ): Promise<boolean>;
  /** Remove a provider factor (after an authorized replacement). */
  removeFactor(
    userId: string,
    factorId: string,
    ctx?: CeremonyContext,
  ): Promise<void>;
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

/**
 * Default adapter. Deny by default: nothing is sent anywhere. Parameters stay
 * optional so a production subclass may declare the port's real signature (an
 * override cannot require arguments the base does not accept).
 */
export class DisabledWebCeremonyProvider implements WebCeremonyProviderPort {
  setPassword(_userId?: string, _newPassword?: string): Promise<void> {
    return Promise.reject(ceremonyUnavailable());
  }
  verifyPassword(): Promise<boolean> {
    return Promise.reject(ceremonyUnavailable());
  }
  deliverLink(
    _userId?: string,
    _purpose?: 'RECOVERY' | 'SETUP',
    _url?: string,
    _issuanceId?: string,
  ): Promise<void> {
    return Promise.reject(ceremonyUnavailable());
  }
  enrollTotp(
    _userId?: string,
    _ctx?: CeremonyContext,
  ): Promise<{ factorId: string; otpauthUri: string }> {
    return Promise.reject(ceremonyUnavailable());
  }
  verifyTotp(): Promise<boolean> {
    return Promise.reject(ceremonyUnavailable());
  }
  removeFactor(
    _userId?: string,
    _factorId?: string,
    _ctx?: CeremonyContext,
  ): Promise<void> {
    return Promise.reject(ceremonyUnavailable());
  }
}
