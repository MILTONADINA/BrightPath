import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';

/** The closed set of refusal reasons the pricing functions return. */
const REFUSALS: Readonly<Record<string, ErrorCode>> = Object.freeze({
  intent_conflict: ErrorCode.LIFECYCLE_INTENT_CONFLICT,
  not_found: ErrorCode.RESOURCE_NOT_FOUND,
  same_person: ErrorCode.OFFER_APPROVAL_CONFLICT,
  already_approved: ErrorCode.OFFER_APPROVAL_CONFLICT,
  not_draft: ErrorCode.OFFER_APPROVAL_CONFLICT,
  effective_not_later: ErrorCode.OFFER_APPROVAL_CONFLICT,
  price_superseded: ErrorCode.OFFER_APPROVAL_CONFLICT,
  supersedes_not_stated: ErrorCode.OFFER_APPROVAL_CONFLICT,
  offer_altered: ErrorCode.OFFER_APPROVAL_CONFLICT,
  country_changed: ErrorCode.OFFER_APPROVAL_CONFLICT,
  invalid_payload: ErrorCode.VALIDATION_FIELD_INVALID,
  effective_in_past: ErrorCode.VALIDATION_FIELD_INVALID,
  invalid_window: ErrorCode.VALIDATION_FIELD_INVALID,
  invalid_terms: ErrorCode.VALIDATION_FIELD_INVALID,
  no_approved_price_version: ErrorCode.OFFER_UNAVAILABLE,
  country_unpriced: ErrorCode.OFFER_UNAVAILABLE,
  school_unavailable: ErrorCode.OFFER_UNAVAILABLE,
  currency_mismatch: ErrorCode.OFFER_UNAVAILABLE,
  school_scope_ambiguous: ErrorCode.OFFER_UNAVAILABLE,
  amount_out_of_range: ErrorCode.OFFER_UNAVAILABLE,
});

export type PricingOutcome<T> =
  | { ok: true; document: T }
  | { ok: false; reason: string; would_supersede?: string[] };

/** The service's pool or one open transaction. */
export type PricingConnection = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Runs one statement that selects exactly one `document` column and row. */
export async function pricingDocument<T>(
  prisma: PricingConnection,
  statement: Prisma.Sql,
): Promise<T> {
  const rows = await prisma.$queryRaw<Array<{ document: T }>>(statement);
  if (rows.length !== 1 || rows[0].document === undefined) {
    throw new Error('Pricing database returned no canonical document');
  }
  return rows[0].document;
}

/** A refused outcome becomes a stable code; an unknown reason is an error. */
export async function pricingWrite<T>(
  prisma: PrismaService,
  statement: Prisma.Sql,
): Promise<T> {
  const outcome = await pricingDocument<PricingOutcome<T>>(prisma, statement);
  if (outcome.ok) return outcome.document;
  const code = REFUSALS[outcome.reason];
  if (!code) throw new Error('Pricing database returned an unknown refusal');
  throw new DomainException(code, 'The price list operation was refused', {
    reason: outcome.reason,
    ...(outcome.would_supersede && {
      would_supersede: outcome.would_supersede,
    }),
  });
}
