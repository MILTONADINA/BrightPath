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
  requireResearchGrant,
} from './research-governance-access.helper';
import {
  intentConflict,
  researchSchoolWhere,
} from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import type {
  ActivateResearchFamilyDto,
  ResearchGovernanceListQueryDto,
} from './dto/university-research-governance.dto';

const CAPABILITY = RESEARCH_GOVERNANCE_CAPABILITY.FAMILY_ACTIVATION;

/**
 * Feature 77 FR-028: the governed lifecycle of a research family activation. Stored grant
 * only; every query names the tenant and the school; each change writes its
 * audit row in the same transaction.
 */
@Injectable()
export class UniversityResearchFamilyActivationService {
  constructor(private readonly prisma: PrismaService) {}

  async activate(
    context: UniversityAuthorizationContext,
    dto: ActivateResearchFamilyDto,
  ) {
    await requireResearchGrant(
      this.prisma,
      context,
      dto.organization_id,
      CAPABILITY,
    );
    const family = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
      family: dto.family,
    };
    const version = dto.profile_version.trim();
    const same = await this.prisma.research_family_activations.findFirst({
      where: { ...family, profile_version: version },
    });
    if (same) {
      // A revoked profile version is never activated again.
      if (same.revoked_at) throw intentConflict();
      return same;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        await tx.research_family_activations.updateMany({
          where: { ...family, revoked_at: null, activated_at: { lt: now } },
          data: { revoked_at: now },
        });
        const created = await tx.research_family_activations.create({
          data: { ...family, profile_version: version, activated_at: now },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: context.tenantId,
            user_id: context.userId,
            action: 'research.family.activated',
            resource_type: 'research_family_activation',
            resource_id: created.id,
            school_id: dto.organization_id,
            changes: { family: dto.family, profile_version: version },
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

  async revoke(context: UniversityAuthorizationContext, id: string) {
    const where = {
      id,
      tenant_id: context.tenantId,
      ...researchSchoolWhere(context.organizationScope),
    };
    const row = await this.prisma.research_family_activations.findFirst({
      where,
    });
    if (!row) throw new NotFoundException('Record not found');
    await requireResearchGrant(
      this.prisma,
      context,
      row.organization_id,
      CAPABILITY,
    );
    const now = new Date();
    // One-way: an ended record keeps its first end instant.
    if (row.revoked_at && row.revoked_at <= now) return row;
    return this.prisma.$transaction(async (tx) => {
      await tx.research_family_activations.updateMany({
        where: {
          id,
          tenant_id: context.tenantId,
          organization_id: row.organization_id,
          OR: [{ revoked_at: null }, { revoked_at: { gt: now } }],
        },
        data: { revoked_at: now },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: context.tenantId,
          user_id: context.userId,
          action: 'research.family.revoked',
          resource_type: 'research_family_activation',
          resource_id: id,
          school_id: row.organization_id,
          changes: { revoked_at: now.toISOString() },
          status: 'success',
        },
      });
      return { ...row, revoked_at: now };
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
    };
    const [rows, total] = await Promise.all([
      this.prisma.research_family_activations.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.research_family_activations.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }
}
