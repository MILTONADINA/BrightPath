import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readOfferingSections } from './university-complete-reads.helper';
import { PrismaService } from '../prisma/prisma.service';
import { allocateSection } from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { AllocateSectionDto } from './dto/tertiary-section-allocation.dto';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import {
  SECTION_ALLOCATION_REFUSALS,
  commitSectionAllocation,
  placementActor,
  placementFacts,
} from './university-section-allocation.helper';

export interface SectionAllocationResult {
  status: 'allocated' | 'replayed';
  allocation_id: string;
  offering_id: string;
  student_id: string;
  section_id: string;
  policy_version: number;
}

type AllocationRow = {
  id: string;
  offering_id: string;
  student_id: string;
  section_id: string;
  policy_version: number;
  intent_id: string;
};

/**
 * UniversitySectionAllocationService — FR-018 / BP-BLUEPRINT-0512-001.
 * One Serializable transaction: intent replay, school scope, actor authority
 * (a learner only places self under learner choice; an allocator needs
 * TERTIARY_SECTION_PLACE and only places under administrator placement),
 * the pure allocateSection verdict against the versioned policy and the
 * section seats, then a compare-and-set seat increment, the allocation row and
 * its audit row. A learner and offering can be allocated exactly once.
 */
@Injectable()
export class UniversitySectionAllocationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async allocate(
    context: UniversityAuthorizationContext,
    dto: AllocateSectionDto,
  ): Promise<SectionAllocationResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.allocateIn(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'SECTION_ALLOCATION_CHANGED_CONCURRENTLY',
          message: 'The section changed concurrently; re-read and retry',
        });
      }
      throw error;
    }
  }

  private async allocateIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: AllocateSectionDto,
  ): Promise<SectionAllocationResult> {
    const tenantId = context.tenantId;
    const leaf = { tenant_id: tenantId, organization_id: dto.organization_id };
    const byIntent = await tx.tertiary_section_allocations.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (
      byIntent &&
      (byIntent.student_id !== dto.student_id ||
        byIntent.offering_id !== dto.offering_id)
    ) {
      throw new ConflictException({
        code: 'INTENT_ID_REUSED',
        message: 'intent_id was already used for a different allocation',
      });
    }
    if (
      !scopeCoversOrganization(context.organizationScope, dto.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'SECTION_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    const actor = await placementActor(tx, this.grants, context, dto, leaf);
    const facts = await placementFacts(tx, leaf, dto.offering_id, new Date());
    const [sections, held] = await Promise.all([
      readOfferingSections(tx, leaf, dto.offering_id),
      tx.tertiary_section_allocations.findMany({
        where: {
          ...leaf,
          offering_id: dto.offering_id,
          student_id: dto.student_id,
        },
        // unique (tenant_id, offering_id, student_id): at most one allocation.
        take: 1,
      }),
    ]);
    const allocations: AllocationRow[] = [
      ...held,
      ...(byIntent ? [byIntent] : []),
    ];
    const verdict = allocateSection({
      policyMode: facts.policy.mode,
      policyVersion: facts.policy.version,
      requestPolicyVersion: dto.policy_version,
      actor,
      learnerId: dto.student_id,
      courseId: dto.offering_id,
      sectionId: dto.section_id,
      intentId: dto.intent_id,
      sections: sections.map((s) => ({
        id: s.id,
        courseId: s.offering_id,
        seatsRemaining: s.capacity - s.allocated_count,
      })),
      allocations: allocations.map((a) => ({
        learnerId: a.student_id,
        courseId: a.offering_id,
        sectionId: a.section_id,
        intentId: a.intent_id,
      })),
    });
    if (verdict.status === 'refused') {
      throw SECTION_ALLOCATION_REFUSALS[verdict.reason]();
    }
    if (verdict.status === 'replayed') {
      const row = allocations.find(
        (a) => a.student_id === verdict.allocation.learnerId,
      ) as AllocationRow;
      return this.resultOf(row, 'replayed');
    }
    const row = await commitSectionAllocation(
      tx,
      context,
      dto,
      sections.find((sec) => sec.id === dto.section_id),
      facts.policy.version,
      actor,
    );
    return this.resultOf(row, 'allocated');
  }

  private resultOf(
    row: AllocationRow,
    status: 'allocated' | 'replayed',
  ): SectionAllocationResult {
    return {
      status,
      allocation_id: row.id,
      offering_id: row.offering_id,
      student_id: row.student_id,
      section_id: row.section_id,
      policy_version: row.policy_version,
    };
  }
}
