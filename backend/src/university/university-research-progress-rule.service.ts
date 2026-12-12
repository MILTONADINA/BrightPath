import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { isUniqueViolation } from './university-research-review.helper';
import {
  intentConflict,
  researchSchoolWhere,
} from './university-research-progress.helper';
import type { CreateProgressRuleDto } from './dto/university-research-progress.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchProgressRuleService - FR-008. A programme approves its own
 * progress rule: a versioned frequency and minimum audience. Each rule is a new
 * version (never an edit), keyed by intent_id, and written with its audit row in
 * one transaction. The programme must lie inside the caller's school.
 */
@Injectable()
export class UniversityResearchProgressRuleService {
  constructor(private readonly prisma: PrismaService) {}

  async createRule(
    context: UniversityAuthorizationContext,
    dto: CreateProgressRuleDto,
  ) {
    const { tenantId, userId } = context;
    const programme = await this.prisma.programs.findFirst({
      where: {
        id: dto.programme_id,
        tenant_id: tenantId,
        ...researchSchoolWhere(context.organizationScope),
      },
      select: { id: true, organization_id: true },
    });
    if (!programme) throw new NotFoundException('Programme not found');
    assertScopeCoversOrganization(
      context.organizationScope,
      programme.organization_id,
      'that programme school',
    );
    const committed = await this.prisma.research_progress_rules.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (
        committed.programme_id !== dto.programme_id ||
        committed.frequency_days !== dto.frequency_days
      )
        throw intentConflict();
      return committed;
    }
    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const latest = await tx.research_progress_rules.findFirst({
          where: { tenant_id: tenantId, programme_id: dto.programme_id },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const created = await tx.research_progress_rules.create({
          data: {
            tenant_id: tenantId,
            organization_id: programme.organization_id,
            programme_id: dto.programme_id,
            version: (latest?.version ?? 0) + 1,
            frequency_days: dto.frequency_days,
            minimum_audience: [...dto.minimum_audience],
            intent_id: dto.intent_id,
            created_by: userId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.progress_rule.created',
            resource_type: 'research_progress_rule',
            resource_id: created.id,
            school_id: programme.organization_id,
            changes: {
              version: created.version,
              frequency_days: dto.frequency_days,
            },
            status: 'success',
          },
        });
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }
}
