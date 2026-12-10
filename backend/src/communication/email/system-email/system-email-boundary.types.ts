import type { EmailOptions } from '../email.service';
import type {
  SystemEmailDenial,
  SystemEmailPurpose,
} from './system-email-issuance.types';

/** Internal only: never bind this contract from an HTTP DTO or generic queue. */
export interface SystemEmailContext {
  readonly kind: 'system';
  readonly purpose: SystemEmailPurpose;
  readonly issuanceId: string;
}

export interface SystemEmailResolution {
  readonly purpose: SystemEmailPurpose;
  readonly issuanceId: string;
  /** Exact server-owned source and budgeted generation, never transport identity. */
  readonly sourceId: string;
  readonly generation: number;
  readonly expiresAt: Date;
  /** Resolver verifies provenance, lifecycle, factor/operation admission and headroom. */
  readonly admitted: boolean;
  readonly recipient: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly origin: string;
  readonly templateVersion: string;
  /** Invitation provenance, reloaded from its row, never the caller's authority. */
  readonly invitationAuthority?: {
    readonly tenantId: string;
    readonly organizationId: string;
    readonly inviterId: string;
  };
}

export interface SystemEmailResolver {
  /** Reload exact scope on EVERY call, including immediately before CAS. */
  resolve(context: SystemEmailContext): Promise<SystemEmailResolution | null>;
}

export interface SystemEmailEnvelope {
  readonly to: string;
  readonly from: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

export interface SystemEmailProvider {
  initiate(
    envelope: SystemEmailEnvelope,
    idempotencyKey: string,
  ): Promise<unknown>;
}

/**
 * Admitted issuance budget for the closed purpose catalogue. ESE "Abuse,
 * storage and operations" makes every number an owner decision, so none has a
 * code default: absent or non-positive configuration denies initiation. The
 * boundary charges one unit per new issuance from these numbers inside the
 * reservation transaction, under the keyed recipient identifier; the ceiling is
 * never applied to an exact delivery retry of the retained issuance.
 */
export interface SystemEmailIssuanceLimits {
  /** Rolling window, in seconds, over which each purpose's ceiling is charged. */
  readonly windowSeconds: number;
  /** Exact ceiling per purpose; every catalogue purpose must be present. */
  readonly perPurpose: Readonly<Record<SystemEmailPurpose, number>>;
}

/** All values require reviewed configuration; there are no production defaults. */
export interface SystemEmailPolicy {
  readonly enabled: boolean;
  readonly namespace: string;
  readonly providerAccount: string;
  readonly sender: string;
  readonly maxPayloadBytes: number;
  readonly approvedOrigins: readonly string[];
  readonly templateVersions: readonly string[];
  /** Owner-decided ceilings and window; absent means deny, never "no limit". */
  readonly issuanceLimits: SystemEmailIssuanceLimits;
  readonly fingerprintKey: Buffer;
  readonly provider: SystemEmailProvider;
  /** Durable redacted denial audit. An outage must never allow initiation. */
  readonly auditDenied: (denial: SystemEmailDenial) => Promise<void>;
}

export type SystemEmailCompatibilityOptions = EmailOptions;
