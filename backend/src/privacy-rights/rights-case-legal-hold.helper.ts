/**
 * Feature 83 FR-013 / US-83.8 / US-83.11: the privacy-rights case reads the
 * legal-hold register itself. The in-force predicate is the one the
 * locale-policy erasure executor applies (locale-policy-erasure.helper.ts,
 * activeHold): not released and not expired, under tenant and school.
 *
 * The register has no per-store column, so one row in force excepts every
 * store but the tombstone. Anything that prevents an answer (no subject on the
 * case, a failed read) counts as held, the convention of
 * platform/tenant-lifecycle/deletion-plan.helper.ts.
 */
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RIGHTS_STORES, RightsStore } from './rights-case-policy.helper';
import { HoldFact } from './rights-fulfilment.helper';
import type { PrivacyDecideRightsCaseDto } from './dto/privacy-rights-decision.dto';
import { PrivacyActor, caseScopeWhere } from './privacy-rights-scope.helper';

type Tx = Prisma.TransactionClient;

/** Basis recorded when the register could not give an answer. */
export const HOLDS_UNKNOWN_REF = 'HOLDS_UNKNOWN';

export interface CaseHoldScope {
  readonly tenantId: string;
  /** null: a case filed at tenant level, so every school's holds apply. */
  readonly organizationId: string | null;
  readonly subjectRef: string | null;
}

/** A read that returns this many learner records may have been cut off. */
const LEARNER_LOOKUP_BOUND = 100;

/**
 * A learner is referenced by a learner record id or by the profile id, and a
 * case and a hold need not use the same one. One profile can have several
 * learner records (only one of them live), so every record of each profile
 * found is matched too; this can only add holds. Null: the records may be cut
 * off at the bound, so there is no answer.
 */
async function subjectRefs(
  tx: Tx,
  tenantId: string,
  subjectRef: string,
): Promise<string[] | null> {
  const named = await tx.students.findMany({
    where: {
      tenant_id: tenantId,
      OR: [{ id: subjectRef }, { profile_id: subjectRef }],
    },
    select: { profile_id: true },
    take: LEARNER_LOOKUP_BOUND,
  });
  const profileIds = [
    ...new Set(named.flatMap((l) => (l.profile_id ? [l.profile_id] : []))),
  ];
  // Every record the first read found under a profile is read again here, so
  // one bound check covers both reads.
  const records = await tx.students.findMany({
    where: { tenant_id: tenantId, profile_id: { in: profileIds } },
    select: { id: true },
    take: LEARNER_LOOKUP_BOUND,
  });
  if (records.length >= LEARNER_LOOKUP_BOUND) return null;
  return [...new Set([subjectRef, ...profileIds, ...records.map((l) => l.id)])];
}

/**
 * The basis of the hold in force on the subject: the register row id (oldest
 * first), HOLDS_UNKNOWN when there is no answer, or null when nothing holds.
 *
 * The read runs in a nested transaction, which is a savepoint: a failed
 * statement is rolled back alone and the caller's transaction can still write
 * the excepted outcome.
 */
export async function registerHoldBasis(
  tx: Tx,
  scope: CaseHoldScope,
  now: Date,
): Promise<string | null> {
  const { tenantId, organizationId, subjectRef } = scope;
  if (!subjectRef) return HOLDS_UNKNOWN_REF;
  try {
    return await tx.$transaction(async (sp) => {
      const refs = await subjectRefs(sp, tenantId, subjectRef);
      if (refs === null) return HOLDS_UNKNOWN_REF;
      const hold = await sp.privacy_legal_holds.findFirst({
        where: {
          tenant_id: tenantId,
          ...(organizationId === null
            ? {}
            : { organization_id: organizationId }),
          subject_ref: { in: refs },
          released_at: null,
          OR: [{ expires_at: null }, { expires_at: { gt: now } }],
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      return hold?.id ?? null;
    });
  } catch (err) {
    // Error class or value type only: a driver message can carry identifiers.
    new Logger('RightsCaseLegalHold').warn(
      `Legal-hold register unreadable: ${err instanceof Error ? err.name : typeof err}`,
    );
    return HOLDS_UNKNOWN_REF;
  }
}

/**
 * The holds of a decision plan: the register's, then the request's, so the
 * request can only add. A register basis holds every store but the tombstone,
 * and comes first so that it is the basis of a store named by both.
 */
export function withRegisterHolds(
  registerBasis: string | null,
  requested: PrivacyDecideRightsCaseDto['holds'],
): HoldFact[] {
  const registered =
    registerBasis === null
      ? []
      : RIGHTS_STORES.filter((s) => s !== 'TOMBSTONE').map((store) => ({
          store,
          basisRef: registerBasis,
        }));
  return [
    ...registered,
    ...(requested ?? []).map((h) => ({
      store: h.store,
      basisRef: h.basis_ref,
    })),
  ];
}

/**
 * The completion step: an erasure item other than the tombstone destroys data,
 * so the register is read again before it is completed. Every other item
 * answers null without a read.
 */
export async function destructiveItemHoldBasis(
  tx: Tx,
  actor: PrivacyActor,
  caseId: string,
  caseType: string,
  store: RightsStore,
): Promise<string | null> {
  if (caseType !== 'ERASURE' || store === 'TOMBSTONE') return null;
  const row = await tx.rights_cases.findFirst({
    where: { id: caseId, ...caseScopeWhere(actor) },
    select: { subject_ref: true, organization_id: true },
  });
  return registerHoldBasis(
    tx,
    {
      tenantId: actor.tenantId,
      organizationId: row?.organization_id ?? null,
      subjectRef: row?.subject_ref ?? null,
    },
    new Date(),
  );
}
