/**
 * BPA-LIBRARY operational signals (spec: Observability & Operations, FR-001).
 *
 * There is no metrics backend in this deployment; the countable signal is a
 * redacted structured log line (one JSON object, `event` + opaque ids only), which
 * the log pipeline turns into counters. Nothing here carries a request body, a
 * credential, a borrower, a title, a copy identifier or ANY id taken from the
 * request: only the verified tenant (and the school once the server resolved it),
 * the operation name and a closed vocabulary of outcomes and reasons.
 */
import { Logger } from '@nestjs/common';

const logger = new Logger('Library');

/**
 * Why a request was denied. A denial for a record outside the caller's tenant,
 * school or standing is answered with the same uniform 404 as a missing record (no
 * existence signal), so `SCOPE_MISS` is a count of "not found within your
 * authority", not proof that the record exists elsewhere.
 */
export type LibraryDenialReason =
  'CAPABILITY_MISS' | 'SCOPE_MISS' | 'STANDING_MISS' | 'SEPARATION_OF_DUTIES';

/** Redacted authorization-denial signal (`library.access.denied`). */
export function logLibraryDenial(
  operation: string,
  reason: LibraryDenialReason,
  tenantId: string,
  organizationId?: string | null,
): void {
  logger.warn(
    JSON.stringify({
      event: 'library.access.denied',
      operation,
      reason,
      tenant: tenantId,
      school: organizationId ?? null,
    }),
  );
}

/**
 * The spec's counters (Observability: loan committed|conflicted, return
 * recorded|duplicate, reservation created|expired|conflicted, fine
 * assessed|appealed|reversed), keyed by operation and outcome. An outcome with no
 * entry is logged without a `signal`.
 */
const SIGNALS: Readonly<
  Record<string, Readonly<Record<string, string>> | undefined>
> = {
  'library.loan.commit': {
    ok: 'library.loan.committed',
    conflicted: 'library.loan.conflicted',
  },
  'library.return.record': {
    ok: 'library.return.recorded',
    duplicate: 'library.return.duplicate',
  },
  'library.reservation.create': {
    ok: 'library.reservation.created',
    conflicted: 'library.reservation.conflicted',
  },
  'library.reservation.expire': { ok: 'library.reservation.expired' },
  'library.fine.assess': { ok: 'library.fine.assessed' },
  'library.appeal.file': { ok: 'library.fine.appealed' },
  'library.appeal.decide': { reversed: 'library.fine.reversed' },
};

export function librarySignal(
  operation: string,
  outcome: string,
): string | null {
  return SIGNALS[operation]?.[outcome] ?? null;
}

/** Redacted operational signal: operation, outcome and opaque ids only. */
export function logLibraryOutcome(
  operation: string,
  outcome: string,
  actor: { readonly tenantId: string },
  organizationId: string,
): void {
  const signal = librarySignal(operation, outcome);
  logger.log(
    JSON.stringify({
      event: 'library.operation',
      operation,
      outcome,
      ...(signal ? { signal } : {}),
      tenant: actor.tenantId,
      school: organizationId,
    }),
  );
}
