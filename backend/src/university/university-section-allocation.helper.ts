import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { AllocateSectionDto } from './dto/tertiary-section-allocation.dto';
import {
  type TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import type {
  SectionAllocationRefusal,
  SectionPlacementMode,
} from '../academic/tertiary-registration.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { publishedVersion } from './registration-policies/policy-read.helper';

/** Maps each allocateSection refusal to its coded HTTP error. */
export const SECTION_ALLOCATION_REFUSALS: Record<
  SectionAllocationRefusal,
  () => HttpException
> = {
  learner_choice_denied: () =>
    new ForbiddenException({
      code: 'SECTION_LEARNER_CHOICE_DENIED',
      message:
        'This programme places learners by administrator; learner choice is denied',
    }),
  wrong_authority: () =>
    new ForbiddenException({
      code: 'SECTION_WRONG_AUTHORITY',
      message: 'Under learner choice only the learner selects the section',
    }),
  policy_changed: () =>
    new ConflictException({
      code: 'SECTION_POLICY_CHANGED',
      message: 'The placement policy changed; re-read it and retry',
    }),
  section_full: () =>
    new ConflictException({
      code: 'SECTION_FULL',
      message: 'The section has no seat remaining',
    }),
  section_not_found: () =>
    new UnprocessableEntityException({
      code: 'SECTION_NOT_FOUND',
      message: 'The section does not belong to this offering',
    }),
};

type Leaf = { tenant_id: string; organization_id: string };

export interface PlacementFacts {
  programmeKey: string;
  policy: { mode: SectionPlacementMode; version: number };
}

/** The offering's programme and the placement policy in effect for it; refuses when either is missing. */
export async function placementFacts(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offeringId: string,
  today: Date,
): Promise<PlacementFacts> {
  const publication = await tx.tertiary_offering_publications.findFirst({
    where: { ...leaf, offering_id: offeringId },
    select: { programme_key: true },
  });
  if (!publication) {
    throw new UnprocessableEntityException({
      code: 'SECTION_OFFERING_NOT_PUBLISHED',
      message: 'The offering has no publication in this school',
    });
  }
  const version = await publishedVersion(
    tx,
    leaf,
    'section',
    today,
    publication.programme_key,
  );
  const policy = await tx.tertiary_section_policies.findFirst({
    where: { ...leaf, programme_key: publication.programme_key, version },
  });
  if (!policy) {
    throw new UnprocessableEntityException({
      code: 'SECTION_POLICY_UNCONFIGURED',
      message: 'No section placement policy is configured for this programme',
    });
  }
  return {
    programmeKey: publication.programme_key,
    policy: {
      mode: policy.mode as SectionPlacementMode,
      version: policy.version,
    },
  };
}

/** A student role places only itself (learner); everyone else must hold the placement capability. */
export async function placementActor(
  tx: Prisma.TransactionClient,
  grants: TertiaryCapabilityGrants,
  context: UniversityAuthorizationContext,
  dto: AllocateSectionDto,
  leaf: { tenant_id: string; organization_id: string },
): Promise<'learner' | 'allocator'> {
  if (context.roleRows.some((r) => r.role === 'student')) {
    const self = await tx.students.findFirst({
      where: { ...leaf, profile_id: context.userId, deleted_at: null },
      select: { id: true },
    });
    if (self?.id !== dto.student_id) {
      throw new ForbiddenException({
        code: 'SECTION_WRONG_LEARNER',
        message: 'A learner may place only themself',
      });
    }
    return 'learner';
  }
  await requireTertiaryCapability(
    grants,
    context,
    'TERTIARY_SECTION_PLACE',
    dto.organization_id,
    'SECTION_PLACE_AUTHORITY_REFUSED',
  );
  const student = await tx.students.findFirst({
    where: { ...leaf, id: dto.student_id, deleted_at: null },
    select: { id: true },
  });
  if (!student) {
    throw new UnprocessableEntityException({
      code: 'SECTION_STUDENT_NOT_FOUND',
      message: 'The learner is not defined in this school',
    });
  }
  return 'allocator';
}

/** Compare-and-set seat increment, the allocation row and its audit row. */
export async function commitSectionAllocation(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  dto: AllocateSectionDto,
  section: { allocated_count: number } | undefined,
  policyVersion: number,
  actor: 'learner' | 'allocator',
) {
  const leaf = {
    tenant_id: context.tenantId,
    organization_id: dto.organization_id,
  };
  const moved = await tx.tertiary_offering_sections.updateMany({
    where: {
      id: dto.section_id,
      ...leaf,
      allocated_count: section?.allocated_count,
    },
    data: { allocated_count: (section?.allocated_count ?? 0) + 1 },
  });
  if (moved.count !== 1) {
    throw new ConflictException({
      code: 'SECTION_CAPACITY_CHANGED',
      message: 'The section capacity changed before commit; retry',
    });
  }
  const row = await tx.tertiary_section_allocations.create({
    data: {
      ...leaf,
      offering_id: dto.offering_id,
      section_id: dto.section_id,
      student_id: dto.student_id,
      policy_version: policyVersion,
      placed_by: actor,
      intent_id: dto.intent_id,
      actor_id: context.userId,
    },
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: context.tenantId,
      user_id: context.userId,
      action: 'tertiary.section.allocated',
      resource_type: 'tertiary_section_allocation',
      resource_id: row.id,
      school_id: dto.organization_id,
      changes: {
        offering_id: dto.offering_id,
        section_id: dto.section_id,
        policy_version: policyVersion,
        placed_by: actor,
      },
      status: 'success',
    },
  });
  return row;
}
