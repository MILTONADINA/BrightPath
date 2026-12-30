/**
 * Provider seam for every feature-05 ceremony. BrightPath never holds password,
 * TOTP seed or backup-code material (FR-002, FR-004, SECURITY_SPEC 1.6): the
 * provider owns verification and BrightPath only orchestrates single-use,
 * budgeted ceremonies around it.
 *
 * Real provider calls are out of scope for this delivery (brief: sandbox or
 * adapter interfaces only, no live keys). The default binding is
 * {@link UnavailableIdentityProvider}, which answers `unavailable` for every
 * call, so an enabled profile without an approved adapter is degraded, never
 * open.
 */
export const IDENTITY_PROVIDER_ADAPTER = Symbol('IDENTITY_PROVIDER_ADAPTER');
export const CEREMONY_NOTIFIER = Symbol('CEREMONY_NOTIFIER');

export type ProviderOutcome<T = void> =
  | { kind: 'ok'; value: T }
  /** Provider policy refused the input (password policy, bad code, replay). */
  | { kind: 'rejected' }
  /** Provider unreachable or answered ambiguously. */
  | { kind: 'unavailable' };

export interface ProviderTotpEnrolment {
  factorId: string;
  /** otpauth:// URI, displayed once, never stored or logged by BrightPath. */
  otpauthUri: string;
}

export interface ProviderFactor {
  factorId: string;
  type: 'totp';
  verified: boolean;
}

export interface IdentityProviderAdapter {
  /** Must stop credential work when the caller's hard deadline aborts. */
  setPassword(
    subjectId: string,
    newPassword: string,
    signal: AbortSignal,
  ): Promise<ProviderOutcome>;
  revokeAllSessions(subjectId: string): Promise<ProviderOutcome>;
  listFactors(subjectId: string): Promise<ProviderOutcome<ProviderFactor[]>>;
  enrolTotp(
    subjectId: string,
    friendlyName: string,
  ): Promise<ProviderOutcome<ProviderTotpEnrolment>>;
  verifyTotp(
    subjectId: string,
    factorId: string,
    code: string,
  ): Promise<ProviderOutcome>;
  removeFactor(subjectId: string, factorId: string): Promise<ProviderOutcome>;
  /**
   * Verifies a fresh, single-use proof that the caller controls the provider
   * identity being linked; returns that identity's stable provider subject.
   */
  verifyIdentityProof(
    subjectId: string,
    provider: string,
    proof: string,
  ): Promise<ProviderOutcome<{ providerSubject: string }>>;
}

export interface CeremonyMessage {
  purpose: 'recovery' | 'setup';
  /** Clear mailbox; passed straight to the sender, never persisted or logged. */
  mailbox: string;
  /** Single-use token for the landing link; never persisted in clear. */
  token: string;
  expiresAt: Date;
}

export interface CeremonyNotifier {
  /** Resolves false on failure; a failed send never fails or authorizes recovery. */
  send(message: CeremonyMessage): Promise<boolean>;
}

const unavailable = <T>(): Promise<ProviderOutcome<T>> =>
  Promise.resolve({ kind: 'unavailable' });

export class UnavailableIdentityProvider implements IdentityProviderAdapter {
  setPassword() {
    return unavailable<void>();
  }
  revokeAllSessions() {
    return unavailable<void>();
  }
  listFactors() {
    return unavailable<ProviderFactor[]>();
  }
  enrolTotp() {
    return unavailable<ProviderTotpEnrolment>();
  }
  verifyTotp() {
    return unavailable<void>();
  }
  removeFactor() {
    return unavailable<void>();
  }
  verifyIdentityProof() {
    return unavailable<{ providerSubject: string }>();
  }
}

export class UnavailableCeremonyNotifier implements CeremonyNotifier {
  send(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
