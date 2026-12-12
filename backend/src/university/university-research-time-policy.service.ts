import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { intentDigest } from './university-research-reminders-db.helper';
import { isValidSchoolTimeZone } from './research-school-time.helper';
import { intervalInvalid } from './university-research-calendar.helper';
import type { RecordSchoolTimePolicyDto } from './dto/university-research-calendar.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchTimePolicyService - FR-023. A school records its timezone as a
 * versioned policy with no default. Only a valid IANA zone is stored, and each
 * version keeps the timezone-rule version it was recorded under.
 */
@Injectable()
export class UniversityResearchTimePolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPolicy(
    context: UniversityAuthorizationContext,
    dto: RecordSchoolTimePolicyDto,
  ) {
    const { tenantId, userId } = context;
    assertScopeCoversOrganization(
      context.organizationScope,
      dto.organization_id,
      'that school',
    );
    if (!isValidSchoolTimeZone(dto.timezone))
      throw intervalInvalid('TIMEZONE_INVALID');
    const school = await this.prisma.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) throw new NotFoundException('School not found');
    const digest = intentDigest([
      dto.organization_id,
      dto.timezone,
      dto.timezone_rule_version,
    ]);
    const committed = await this.prisma.research_school_time_policies.findFirst(
      {
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      },
    );
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return committed;
    }
    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_school_time_policies.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            timezone: dto.timezone,
            timezone_rule_version: dto.timezone_rule_version,
            intent_id: dto.intent_id,
            intent_digest: digest,
            recorded_by: userId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.school_time_policy.recorded',
            resource_type: 'research_school_time_policy',
            resource_id: created.id,
            school_id: dto.organization_id,
            changes: { timezone_rule_version: dto.timezone_rule_version },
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
