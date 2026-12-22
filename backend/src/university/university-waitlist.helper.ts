import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { OfferReleasedSeatDto } from './dto/tertiary-waitlist.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { membershipActive } from './university-learner-access.helper';
import { readReservedHolders } from './university-complete-reads.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { publishedVersion } from './registration-policies/policy-read.helper';

type Leaf = { tenant_id: string; organization_id: string };

export function requireWaitlistScope(
  context: UniversityAuthorizationContext,
  organizationId: string,
): void {
  if (!scopeCoversOrganization(context.organizationScope, organizationId)) {
    throw new ForbiddenException({
      code: 'WAITLIST_SCHOOL_SCOPE_REFUSED',
      message: 'Your role is not scoped to this school',
    });
  }
}

/** The waitlist is disabled until a policy version exists for the offering's programme. */
export async function waitlistPolicy(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offeringId: string,
  today: Date,
): Promise<{ programmeKey: string; offerExpiryHours: number }> {
  const publication = await tx.tertiary_offering_publications.findFirst({
    where: { ...leaf, offering_id: offeringId },
    select: { programme_key: true },
  });
  if (!publication) {
    throw new UnprocessableEntityException({
      code: 'WAITLIST_OFFERING_NOT_PUBLISHED',
      message: 'The offering has no publication in this school',
    });
  }
  const version = await publishedVersion(
    tx,
    leaf,
    'waitlist',
    today,
    publication.programme_key,
  );
  const policy = await tx.tertiary_waitlist_policies.findFirst({
    where: { ...leaf, programme_key: publication.programme_key, version },
  });
  if (!policy) {
    throw new ConflictException({
      code: 'WAITLIST_DISABLED',
      message: 'No waitlist policy is configured for this programme',
    });
  }
  return {
    programmeKey: publication.programme_key,
    offerExpiryHours: policy.offer_expiry_hours,
  };
}

/**
 * Whether each waiting position is eligible now: still waiting, an active learner of
 * this school, holding no seat in the offering and in an active programme enrolment.
 */
export async function waitlistEligibility(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offeringId: string,
  programmeKey: string,
  positions: Array<{ student_id: string; status: string }>,
): Promise<Map<string, boolean>> {
  const [students, held] = await Promise.all([
    tx.students.findMany({
      where: {
        ...leaf,
        id: { in: positions.map((p) => p.student_id) },
        deleted_at: null,
      },
      select: { id: true, current_status: true },
      // students.id is unique, so at most one row per requested position.
      take: positions.length,
    }),
    readReservedHolders(tx, leaf.tenant_id, offeringId),
  ]);
  const eligibility = new Map<string, boolean>();
  for (const p of positions) {
    const learner = students.find((s) => s.id === p.student_id);
    eligibility.set(
      p.student_id,
      p.status === 'waiting' &&
        learner?.current_status === 'active' &&
        !held.some((h) => h.student_id === p.student_id) &&
        (await membershipActive(tx, leaf, p.student_id, programmeKey)),
    );
  }
  return eligibility;
}

/** The release must be a seat-freeing transition (drop, withdraw or swap) of this offering and school. */
export async function requireRelease(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  dto: OfferReleasedSeatDto,
): Promise<void> {
  const release = await tx.tertiary_registration_transitions.findFirst({
    where: {
      id: dto.release_id,
      ...leaf,
      offering_id: dto.offering_id,
      kind: { in: ['drop', 'withdraw', 'swap'] },
    },
    select: { id: true },
  });
  if (!release) {
    throw new UnprocessableEntityException({
      code: 'WAITLIST_RELEASE_NOT_FOUND',
      message: 'The release is not a seat-freeing transition of this offering',
    });
  }
}

/** The pending offer, the offered position marker and the audit row, in the caller's transaction. */
export async function writeWaitlistOffer(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  dto: OfferReleasedSeatDto,
  offer: {
    studentId: string;
    status: string;
    expiresAt: Date;
    remaining: number;
  },
): Promise<void> {
  const leaf = {
    tenant_id: context.tenantId,
    organization_id: dto.organization_id,
  };
  await tx.tertiary_waitlist_offers.create({
    data: {
      ...leaf,
      offering_id: dto.offering_id,
      student_id: offer.studentId,
      release_id: dto.release_id,
      status: offer.status,
      expires_at: offer.expiresAt,
      actor_id: context.userId,
    },
  });
  await tx.tertiary_waitlist_positions.updateMany({
    where: {
      ...leaf,
      offering_id: dto.offering_id,
      student_id: offer.studentId,
    },
    data: { status: 'offered' },
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: context.tenantId,
      user_id: context.userId,
      action: 'tertiary.waitlist.offer_created',
      resource_type: 'tertiary_waitlist_offer',
      resource_id: dto.release_id,
      school_id: dto.organization_id,
      changes: {
        offering_id: dto.offering_id,
        remaining_positions: offer.remaining,
      },
      status: 'success',
    },
  });
}
