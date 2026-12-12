import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Leaf = { tenant_id: string; organization_id: string };

/** One claimed accommodation for one requested offering. */
export interface RegistrationAccommodationClaim {
  offering_id: string;
  accommodation_id: string;
}

/** The accommodation predicate input of one offering's snapshot. */
export interface AccommodationPredicateInput {
  required: boolean;
  valid: boolean;
}

/** The registration policy facts that decide whether an accommodation is current and authorised. */
export interface AccommodationPolicy {
  /** The effective registration policy version; null when none is configured. */
  version: number | null;
  /** The accommodation authority the policy names; null means no authority is configured. */
  authority: string | null;
}

const NOT_REQUIRED: AccommodationPredicateInput = {
  required: false,
  valid: true,
};
const REFUSED: AccommodationPredicateInput = { required: true, valid: false };

interface AccommodationRow {
  id: string;
  offering_id: string;
  policy_version: number;
  authority: string;
  status: string;
  approved_by: string | null;
  approved_at: Date | null;
  expires_at: Date;
  consumed_aggregate_id: string | null;
}

/**
 * True only for an approved, unconsumed, unexpired record bound to exactly this
 * offering, approved by the authority the effective policy names under that same
 * policy version. Anything else is stale (expired, consumed, revoked, pending,
 * superseded policy) or unauthorised (other authority, no authority configured).
 */
export function accommodationIsCurrent(
  row: AccommodationRow,
  claim: RegistrationAccommodationClaim,
  policy: AccommodationPolicy,
  now: Date,
): boolean {
  return (
    row.offering_id === claim.offering_id &&
    row.status === 'approved' &&
    row.approved_by !== null &&
    row.approved_at !== null &&
    row.consumed_aggregate_id === null &&
    row.expires_at.getTime() > now.getTime() &&
    policy.authority !== null &&
    row.authority === policy.authority &&
    policy.version !== null &&
    row.policy_version === policy.version
  );
}

/**
 * FR-003 / FR-004 / BP-BLUEPRINT-0505-001: the accommodation predicate of every
 * requested offering, read inside the caller's transaction. No claim for an
 * offering means no accommodation is required. A claim must resolve to a record
 * of this tenant, leaf school, learner and offering that is current under the
 * policy-named authority; otherwise the predicate refuses. Two claims for one
 * offering refuse. A claim for an offering that is not requested is a coded 422.
 * Only the predicate result leaves this helper (accommodation is special-category
 * data and never appears in an error or log).
 */
export async function resolveAccommodations(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  input: {
    studentId: string;
    offeringIds: string[];
    claims: RegistrationAccommodationClaim[] | undefined;
    policy: AccommodationPolicy;
    now: Date;
  },
): Promise<Map<string, AccommodationPredicateInput>> {
  const result = new Map<string, AccommodationPredicateInput>(
    input.offeringIds.map((id) => [id, NOT_REQUIRED]),
  );
  const claims = input.claims ?? [];
  if (claims.length === 0) return result;
  if (claims.some((c) => !result.has(c.offering_id))) {
    throw new UnprocessableEntityException({
      code: 'REGISTRATION_ACCOMMODATION_CLAIM_UNBOUND',
      message: 'An accommodation claim names an offering that is not requested',
    });
  }
  const rows: AccommodationRow[] =
    await tx.tertiary_registration_accommodations.findMany({
      where: {
        ...leaf,
        student_id: input.studentId,
        id: { in: claims.map((c) => c.accommodation_id) },
        offering_id: { in: input.offeringIds },
      },
      select: {
        id: true,
        offering_id: true,
        policy_version: true,
        authority: true,
        status: true,
        approved_by: true,
        approved_at: true,
        expires_at: true,
        consumed_aggregate_id: true,
      },
      take: claims.length,
    });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const perOffering = new Map<string, number>();
  for (const claim of claims) {
    perOffering.set(
      claim.offering_id,
      (perOffering.get(claim.offering_id) ?? 0) + 1,
    );
  }
  for (const claim of claims) {
    const row = byId.get(claim.accommodation_id);
    const valid =
      perOffering.get(claim.offering_id) === 1 &&
      row !== undefined &&
      accommodationIsCurrent(row, claim, input.policy, input.now);
    result.set(claim.offering_id, valid ? { required: true, valid } : REFUSED);
  }
  return result;
}

/**
 * Consumes every claimed accommodation whose offering the aggregate committed, in
 * the commit's transaction, with one audit row per consumed record. The guarded
 * update (still approved and unconsumed) makes a concurrent second use an
 * explicit conflict that rolls the whole commit back.
 */
export async function consumeAccommodations(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  input: {
    studentId: string;
    userId: string;
    aggregateId: string;
    committedOfferingIds: string[];
    claims: RegistrationAccommodationClaim[] | undefined;
    now: Date;
  },
): Promise<number> {
  const committed = new Set(input.committedOfferingIds);
  let consumed = 0;
  for (const claim of input.claims ?? []) {
    if (!committed.has(claim.offering_id)) continue;
    const update = await tx.tertiary_registration_accommodations.updateMany({
      where: {
        ...leaf,
        id: claim.accommodation_id,
        student_id: input.studentId,
        offering_id: claim.offering_id,
        status: 'approved',
        consumed_aggregate_id: null,
      },
      data: {
        consumed_aggregate_id: input.aggregateId,
        consumed_at: input.now,
      },
    });
    if (update.count !== 1) {
      throw new ConflictException({
        code: 'REGISTRATION_CHANGED_CONCURRENTLY',
        message: 'Registration changed concurrently; re-validate and retry',
      });
    }
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: leaf.tenant_id,
        user_id: input.userId,
        action: 'tertiary.registration.accommodation_consumed',
        resource_type: 'tertiary_registration_accommodation',
        resource_id: claim.accommodation_id,
        school_id: leaf.organization_id,
        changes: { aggregate_id: input.aggregateId },
        status: 'success',
      },
    });
    consumed += 1;
  }
  return consumed;
}
