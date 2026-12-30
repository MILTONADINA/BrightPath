import { Logger } from '@nestjs/common';
import type { WebCeremony } from './ceremony-catalogue';

/**
 * Feature 42 Security, Privacy & Offline / Observability: named ceremony
 * signals. A signal carries the ceremony, a closed reason code and at most one
 * opaque reference (an attempt or link uuid). It never carries an email, IP,
 * token, cookie, handle, code, password, redirect URL or provider payload
 * (LB-26 redaction).
 */
export const CEREMONY_SIGNALS = Object.freeze({
  DISABLED_INVOCATION: 'disabled ceremony invocation',
  CEREMONY_DENIED: 'ceremony.denied',
  CREDENTIAL_MODE_REJECTED: 'credential_mode_rejected',
  SESSION_DENIED: 'session.denied',
  SESSION_CREATED: 'session.created',
  ISSUE_REJECTED: 'ceremony issue rejection',
  CLAIM_REJECTED: 'ceremony claim rejection',
  DELIVERY_FAILED: 'ceremony delivery failure',
  /** FR-016: provider sessions not ended; the authentication-time cutoff holds. */
  PROVIDER_REVOCATION_PENDING: 'ceremony provider revocation pending',
  MFA_ENROLLED: 'mfa.enrolled',
  MFA_REPLACED: 'mfa.replaced',
  ELEVATION_GRANTED: 'elevation.granted',
});
export type CeremonySignalName =
  (typeof CEREMONY_SIGNALS)[keyof typeof CEREMONY_SIGNALS];

export interface CeremonySignal {
  readonly signal: CeremonySignalName;
  readonly ceremony: WebCeremony;
  /** Closed, upper-snake reason code; never free text. */
  readonly reason: string;
  /** Opaque uuid of the attempt/link/binding, when one exists. */
  readonly ref?: string;
}

export interface CeremonySignalSink {
  emit(signal: CeremonySignal): void;
}

const REASON = /^[A-Z][A-Z0-9_]{0,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Structured, redacted log sink. Malformed fields are dropped, not echoed. */
export class LoggerCeremonySignalSink implements CeremonySignalSink {
  private readonly logger = new Logger('WebCeremonies');

  emit(signal: CeremonySignal): void {
    const entry = {
      signal: signal.signal,
      ceremony: signal.ceremony,
      reason: REASON.test(signal.reason) ? signal.reason : 'UNSPECIFIED',
      ...(signal.ref && UUID.test(signal.ref) ? { ref: signal.ref } : {}),
    };
    try {
      this.logger.warn(JSON.stringify(entry));
    } catch {
      // A logging failure never changes a ceremony outcome.
    }
  }
}
