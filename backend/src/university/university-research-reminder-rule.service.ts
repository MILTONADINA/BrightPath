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
import { intentDigest } from './university-research-reminders-db.helper';
import type {
  CreateReminderRuleDto,
  RecordReminderConsentDto,
} from './dto/university-research-reminders.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchReminderRuleService - FR-019 / US-77.11. A programme approves
 * a due-work reminder rule (versioned, never edited) and the consent ledger records
 * each recipient's consent for a purpose. Both are keyed by intent_id and audited in
 * the same transaction. No default cadence or consent is ever assumed.
 */
@Injectable()
export class UniversityResearchReminderRuleService {
  constructor(private readonly prisma: PrismaService) {}

  async createRule(
    context: UniversityAuthorizationContext,
    dto: CreateReminderRuleDto,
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
    const committed = await this.prisma.research_reminder_rules.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (
        committed.programme_id !== dto.programme_id ||
        committed.due_work !== dto.due_work ||
        committed.lead_days !== dto.lead_days
      )
        throw intentConflict();
      return committed;
    }
    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const latest = await tx.research_reminder_rules.findFirst({
          where: {
            tenant_id: tenantId,
            programme_id: dto.programme_id,
            due_work: dto.due_work,
          },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const created = await tx.research_reminder_rules.create({
          data: {
            tenant_id: tenantId,
            organization_id: programme.organization_id,
            programme_id: dto.programme_id,
            due_work: dto.due_work,
            version: (latest?.version ?? 0) + 1,
            lead_days: dto.lead_days,
            intent_id: dto.intent_id,
            intent_digest: intentDigest([
              programme.organization_id,
              dto.programme_id,
              dto.due_work,
              dto.lead_days,
            ]),
            created_by: userId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.reminder_rule.created',
            resource_type: 'research_reminder_rule',
            resource_id: created.id,
            school_id: programme.organization_id,
            changes: { due_work: dto.due_work, version: created.version },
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

  async recordConsent(
    context: UniversityAuthorizationContext,
    dto: RecordReminderConsentDto,
  ) {
    const { tenantId, userId } = context;
    assertScopeCoversOrganization(
      context.organizationScope,
      dto.organization_id,
      'that recipient school',
    );
    const digest = intentDigest([
      dto.organization_id,
      dto.recipient_user_id,
      dto.purpose,
      dto.active,
    ]);
    const committed = await this.prisma.research_reminder_consents.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return committed;
    }
    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_reminder_consents.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            recipient_user_id: dto.recipient_user_id,
            purpose: dto.purpose,
            active: dto.active,
            recorded_by: userId,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.reminder_consent.recorded',
            resource_type: 'research_reminder_consent',
            resource_id: created.id,
            school_id: dto.organization_id,
            changes: { purpose: dto.purpose, active: dto.active },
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
