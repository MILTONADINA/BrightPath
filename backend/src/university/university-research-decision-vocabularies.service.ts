import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  RESEARCH_GOVERNANCE_CAPABILITY,
  governedProgrammeSchool,
  requireResearchGrant,
} from './research-governance-access.helper';
import {
  intentConflict,
  researchSchoolWhere,
} from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import type {
  PublishDecisionVocabularyDto,
  ResearchGovernanceListQueryDto,
} from './dto/university-research-governance.dto';

const CAPABILITY = RESEARCH_GOVERNANCE_CAPABILITY.DECISION_VOCABULARY;

/**
 * Feature 77 FR-026: the governed lifecycle of a programme decision vocabulary. Stored grant
 * only; every query names the tenant and the school; each change writes its
 * audit row in the same transaction.
 */
@Injectable()
export class UniversityResearchDecisionVocabularyService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    context: UniversityAuthorizationContext,
    dto: PublishDecisionVocabularyDto,
  ) {
    const school = await governedProgrammeSchool(
      this.prisma,
      context,
      dto.programme_id,
      CAPABILITY,
    );
    const labels = dto.labels.map((label) => label.trim());
    const same = await this.prisma.decision_vocabularies.findFirst({
      where: {
        tenant_id: context.tenantId,
        organization_id: school,
        programme_id: dto.programme_id,
        version: dto.version.trim(),
      },
    });
    if (same) {
      if (JSON.stringify(same.labels) !== JSON.stringify(labels))
        throw intentConflict();
      return same;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.decision_vocabularies.create({
          data: {
            tenant_id: context.tenantId,
            organization_id: school,
            programme_id: dto.programme_id,
            version: dto.version.trim(),
            labels,
            valid_from: new Date(),
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: context.tenantId,
            user_id: context.userId,
            action: 'research.decision_vocabulary.published',
            resource_type: 'research_decision_vocabulary',
            resource_id: created.id,
            school_id: school,
            changes: { version: created.version },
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

  async end(context: UniversityAuthorizationContext, id: string) {
    const where = {
      id,
      tenant_id: context.tenantId,
      ...researchSchoolWhere(context.organizationScope),
    };
    const row = await this.prisma.decision_vocabularies.findFirst({ where });
    if (!row) throw new NotFoundException('Record not found');
    await requireResearchGrant(
      this.prisma,
      context,
      row.organization_id,
      CAPABILITY,
    );
    const now = new Date();
    // One-way: an ended record keeps its first end instant.
    if (row.valid_to && row.valid_to <= now) return row;
    return this.prisma.$transaction(async (tx) => {
      await tx.decision_vocabularies.updateMany({
        where: {
          id,
          tenant_id: context.tenantId,
          organization_id: row.organization_id,
          OR: [{ valid_to: null }, { valid_to: { gt: now } }],
        },
        data: { valid_to: now },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: context.tenantId,
          user_id: context.userId,
          action: 'research.decision_vocabulary.ended',
          resource_type: 'research_decision_vocabulary',
          resource_id: id,
          school_id: row.organization_id,
          changes: { valid_to: now.toISOString() },
          status: 'success',
        },
      });
      return { ...row, valid_to: now };
    });
  }

  async list(
    context: UniversityAuthorizationContext,
    query: ResearchGovernanceListQueryDto,
  ) {
    await requireResearchGrant(
      this.prisma,
      context,
      query.organization_id,
      CAPABILITY,
    );
    const limit = query.limit ?? 50;
    const where = {
      tenant_id: context.tenantId,
      organization_id: query.organization_id,
      ...(query.programme_id ? { programme_id: query.programme_id } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.decision_vocabularies.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.decision_vocabularies.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }
}
