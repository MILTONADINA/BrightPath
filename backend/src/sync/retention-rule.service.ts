import { Injectable, NotFoundException } from '@nestjs/common';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { lifecycleRequestDigest } from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  DraftRetentionRuleDto,
  PublishRetentionRuleDto,
  TerminateRetentionRuleDto,
} from './dto/retention-rule.dto';
import { ruleSchool, ruleView, writeRuleAudit } from './retention-rule.helper';

type RuleActor = ReturnType<typeof schoolGrantActor>;

/**
 * J203 / BM-345 (FR-032, addition): the school retention rule. Versions are
 * append-only; one person drafts and a different person publishes with a
 * second factor; a published rule ends with a reason.
 */
@Injectable()
export class RetentionRuleService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(dto: DraftRetentionRuleDto, actor: RuleActor) {
    const schoolId = ruleSchool(actor);
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.sync_retention_rules.findFirst({
        where: { tenant_id: actor.tenantId, organization_id: schoolId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const row = await tx.sync_retention_rules.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          version: (latest?.version ?? 0) + 1,
          period_days: dto.period_days,
          lawful_basis: dto.lawful_basis,
          basis_reason: dto.basis_reason,
          state: 'draft',
          drafted_by: actor.userId,
          intent_id: dto.intent_id,
          request_digest: lifecycleRequestDigest('sync.retention_rule.draft', {
            period_days: dto.period_days,
            lawful_basis: dto.lawful_basis,
            basis_reason: dto.basis_reason,
          }),
        },
      });
      await writeRuleAudit(tx, actor, row, 'CREATE');
      return ruleView(row);
    });
  }

  async publish(dto: PublishRetentionRuleDto, actor: RuleActor) {
    const schoolId = ruleSchool(actor);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.sync_retention_rules.findFirst({
        where: {
          id: dto.rule_id,
          tenant_id: actor.tenantId,
          organization_id: schoolId,
        },
      });
      if (!row) throw new NotFoundException('Record not found');
      if (row.state === 'live' && row.approved_by === actor.userId)
        return ruleView(row);
      if (row.drafted_by === actor.userId) {
        throw new DomainException(
          ErrorCode.TENANT_RESTRICTION_CONFLICT,
          'Another person must publish this draft',
        );
      }
      if (row.state !== 'draft' || row.version !== dto.reviewed_version) {
        throw new DomainException(
          ErrorCode.TENANT_RESTRICTION_CONFLICT,
          'The rule changed since it was reviewed',
        );
      }
      const now = new Date();
      await tx.sync_retention_rules.updateMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          state: 'live',
        },
        data: {
          state: 'ended',
          valid_to: now,
          terminated_by: actor.userId,
          terminate_reason: 'Superseded by a newer version',
        },
      });
      const updated = await tx.sync_retention_rules.update({
        where: { id: row.id },
        data: {
          state: 'live',
          approved_by: actor.userId,
          approved_at: now,
          valid_from: now,
          request_digest: lifecycleRequestDigest('sync.retention_rule.publish', {
            rule_id: dto.rule_id,
            reviewed_version: dto.reviewed_version,
          }),
        },
      });
      await writeRuleAudit(tx, actor, updated, 'UPDATE');
      return ruleView(updated);
    });
  }

  async terminate(dto: TerminateRetentionRuleDto, actor: RuleActor) {
    const schoolId = ruleSchool(actor);
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.sync_retention_rules.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          state: 'live',
        },
        orderBy: { version: 'desc' },
      });
      if (!row) {
        throw new DomainException(
          ErrorCode.TENANT_RESTRICTION_CONFLICT,
          'No published rule to end',
        );
      }
      const updated = await tx.sync_retention_rules.update({
        where: { id: row.id },
        data: {
          state: 'ended',
          valid_to: new Date(),
          terminated_by: actor.userId,
          terminate_reason: dto.reason,
        },
      });
      await writeRuleAudit(tx, actor, updated, 'UPDATE');
    });
    return this.stateView(actor);
  }

  async stateView(actor: RuleActor) {
    const schoolId = ruleSchool(actor);
    const versions = await this.prisma.sync_retention_rules.findMany({
      where: { tenant_id: actor.tenantId, organization_id: schoolId },
      orderBy: { version: 'desc' },
      take: 100,
    });
    const live = versions.find((row) => row.state === 'live') ?? null;
    return {
      live: live ? ruleView(live) : null,
      versions: versions.map(ruleView),
    };
  }
}
