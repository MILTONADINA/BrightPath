import type { Prisma } from '@prisma/client';
import type { AdmissionContext } from './manifest-admission.helper';
import { isPlainObject } from './release-authority-canonical.helper';
import type {
  ControlAuthority,
  OperatorSession,
} from './release-authority-control.service';

/**
 * ADR-007 D-CP-2: "an authenticated platform-operator session carries ingress
 * accountability (MFA step-up, CSRF on the BFF channel, rate limit, and an
 * idempotency key bound to the evidence digest). A relayed machine submission
 * without an operator session is refused. A session alone never authorizes
 * widening, re-enable, recovery or key registration."
 *
 * This is the ONE adapter between the control service and whatever server-owned
 * authority holds the session. It adds no authority: it only turns an answer it
 * cannot trust into either a closed, well-typed OperatorSession or null. The
 * owner signature still carries the authority (the store checks the receipt),
 * and the session facts are never read from the request body, a header or a
 * claim. The source is ReleaseControlOperatorSessionSource (ADR-007 Amendment
 * 4, ruling R1): the PLATFORM_RELEASE_CONTROL step-up proves MFA, and the
 * idempotency key and evidence digest come from the server-side elevation row
 * the operator bound in that step-up.
 */
export interface ControlOperationBinding {
  readonly idempotency_key: string;
  readonly evidence_digest: string;
}
export interface OperatorSessionSource {
  /** The server-owned session for an opaque reference; unknown/expired: null. */
  resolve(reference: string): Promise<unknown>;
  /**
   * Ruling R1: consume the one unconsumed step-up of this session bound to
   * exactly this operation, inside `tx` (the operation's own transaction) or,
   * without one, in a transaction of its own. True only when exactly one
   * elevation was consumed; anything else is false.
   */
  consume(
    reference: string,
    binding: ControlOperationBinding,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}
export interface ControlContextSource {
  /** Fresh verified boot/build/clock material; no default production policy. */
  resolve(): Promise<AdmissionContext | null>;
}

const SESSION_KEYS = [
  'principal',
  'owner',
  'platform_operator',
  'mfa_stepped_up',
  'channel',
  'csrf_verified',
  'rate_limit_allowed',
  'idempotency_key',
  'evidence_digest',
] as const;
const FLAGS = [
  'owner',
  'platform_operator',
  'mfa_stepped_up',
  'csrf_verified',
  'rate_limit_allowed',
] as const;
const TEXTS = ['principal', 'idempotency_key', 'evidence_digest'] as const;

/** A closed shape: an unknown, missing or mistyped field is no session. */
export function closedOperatorSession(raw: unknown): OperatorSession | null {
  if (!isPlainObject(raw)) return null;
  const keys = Object.keys(raw);
  if (
    keys.length !== SESSION_KEYS.length ||
    !SESSION_KEYS.every((key) => keys.includes(key))
  )
    return null;
  if (FLAGS.some((key) => typeof raw[key] !== 'boolean')) return null;
  if (TEXTS.some((key) => typeof raw[key] !== 'string' || raw[key] === ''))
    return null;
  if (raw.channel !== 'BFF' && raw.channel !== 'OPERATOR') return null;
  return {
    principal: String(raw.principal),
    owner: raw.owner === true,
    platform_operator: raw.platform_operator === true,
    mfa_stepped_up: raw.mfa_stepped_up === true,
    channel: raw.channel,
    csrf_verified: raw.csrf_verified === true,
    rate_limit_allowed: raw.rate_limit_allowed === true,
    idempotency_key: String(raw.idempotency_key),
    evidence_digest: String(raw.evidence_digest),
  };
}

export class OperatorSessionControlAuthority implements ControlAuthority {
  constructor(
    private readonly sessions: OperatorSessionSource,
    private readonly contexts: ControlContextSource,
  ) {}

  async session(reference: string): Promise<OperatorSession | null> {
    if (typeof reference !== 'string' || reference === '') return null;
    try {
      return closedOperatorSession(await this.sessions.resolve(reference));
    } catch {
      return null;
    }
  }

  async context(): Promise<AdmissionContext | null> {
    try {
      return await this.contexts.resolve();
    } catch {
      return null;
    }
  }

  /**
   * Single use (ruling R1). Not wrapped in a catch: inside an operation's
   * transaction a database error must roll that transaction back.
   */
  async consume(
    reference: string,
    binding: ControlOperationBinding,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (typeof reference !== 'string' || reference === '') return false;
    return (await this.sessions.consume(reference, binding, tx)) === true;
  }
}
