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
  PublishExaminerRuleDto,
  ResearchGovernanceListQueryDto,
} from './dto/university-research-governance.dto';

const CAPABILITY = RESEARCH_GOVERNANCE_CAPABILITY.EXAMINER_RULE;

/**
 * Feature 77 FR-027: the governed lifecycle of a programme examiner rule. Stored grant
 * only; every query names the tenant and the school; each change writes its
 * audit row in the same transaction.
 */
@Injectable()
export class UniversityResearchExaminerRuleService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    context: UniversityAuthorizationContext,
    dto: PublishExaminerRuleDto,
  ) {
    const school = await governedProgrammeSchool(
      this.prisma,
      context,
      dto.programme_id,
      CAPABILITY,
    );
    const programme = {
      tenant_id: context.tenantId,
      organization_id: school,
      programme_id: dto.programme_id,
    };
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.examiner_rules.findFirst({
          where: programme,
          orderBy: { version: 'desc' },
        });
        if (latest && latest.version >= dto.version) {
          const replay =
            latest.version === dto.version &&
            latest.external_examiner_required ===
              dto.external_examiner_required &&
            latest.viva_required === dto.viva_required;
          if (!replay) throw intentConflict();
          return latest;
        }
        const now = new Date();
        await tx.examiner_rules.updateMany({
          where: {
            ...programme,
            OR: [{ valid_to: null }, { valid_to: { gt: now } }],
          },
          data: { valid_to: now },
        });
        const created = await tx.examiner_rules.create({
          data: {
            ...programme,
            version: dto.version,
            external_examiner_required: dto.external_examiner_required,
            viva_required: dto.viva_required,
            valid_from: now,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: context.tenantId,
            user_id: context.userId,
            action: 'research.examiner_rule.published',
            resource_type: 'research_examiner_rule',
            resource_id: created.id,
            school_id: school,
            changes: {
              version: created.version,
              external_examiner_required: dto.external_examiner_required,
              viva_required: dto.viva_required,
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

  async end(context: UniversityAuthorizationContext, id: string) {
    const where = {
      id,
      tenant_id: context.tenantId,
      ...researchSchoolWhere(context.organizationScope),
    };
    const row = await this.prisma.examiner_rules.findFirst({ where });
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
      await tx.examiner_rules.updateMany({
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
          action: 'research.examiner_rule.ended',
          resource_type: 'research_examiner_rule',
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
      this.prisma.examiner_rules.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.examiner_rules.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }
}
