import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 93 response projections. Money is serialized as an exact decimal
 * string with its currency; no float ever leaves the service.
 */

export interface TermRow {
  id: string;
  term_no: number;
  starts_at: Date;
  ends_at: Date;
  plan_version_id: string;
  price_version_id: string;
  currency: string;
  amount: Prisma.Decimal;
  status: string;
  source: string;
}

export interface IntentRow {
  id: string;
  term_id: string;
  amount: Prisma.Decimal;
  currency: string;
  method: string;
  status: string;
  effect_id: string;
  evidence_ref: string | null;
  version: number;
}

export function termView(t: TermRow) {
  return {
    id: t.id,
    term_no: t.term_no,
    starts_at: t.starts_at.toISOString(),
    ends_at: t.ends_at.toISOString(),
    plan_version_id: t.plan_version_id,
    price_version_id: t.price_version_id,
    currency: t.currency,
    amount: new Prisma.Decimal(t.amount).toFixed(6),
    status: t.status,
    source: t.source,
  };
}

export function intentView(i: IntentRow) {
  return {
    id: i.id,
    term_id: i.term_id,
    amount: new Prisma.Decimal(i.amount).toFixed(6),
    currency: i.currency,
    method: i.method,
    status: i.status,
    effect_id: i.effect_id,
    evidence_ref: i.evidence_ref,
    version: i.version,
  };
}

/** Same intent, different request: the registered reuse conflict. */
export function intentReuseConflict(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent_id was already used with a different request.',
  );
}

export function transitionRefused(refusals: string[]): DomainException {
  return new DomainException(
    ErrorCode.SUBSCRIPTION_TRANSITION_REFUSED,
    'The subscription transition is not permitted.',
    { refusals },
  );
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
