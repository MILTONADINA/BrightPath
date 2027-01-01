import { Injectable, NotFoundException } from '@nestjs/common';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  DraftRetentionRuleDto,
  PublishRetentionRuleDto,
  TerminateRetentionRuleDto,
} from './dto/retention-rule.dto';
import {
  lockStillHolding,
  ruleView,
  writeRuleAudit,
} from './retention-rule.helper';

type RuleActor = ReturnType<typeof schoolGrantActor>;

const DRAFT = ['reports.retention.draft'];
const PUBLISH = ['reports.retention.publish'];

const changed = (message: string) =>
  new DomainException(ErrorCode.TENANT_RESTRICTION_CONFLICT, message);

/**
 * J203 / BM-345 (FR-032, addition): the school retention rule. Versions are
 * append-only; one person drafts and a different person publishes with a
 * second factor; a published rule ends with a reason.
 */
@Injectable()
export class RetentionRuleService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(dto: DraftRetentionRuleDto, actor: RuleActor, schoolId: string) {
    // The person and the school are part of what the intent is bound to.
    const digest = lifecycleRequestDigest('sync.retention_rule.draft', {
      school: schoolId,
      person: actor.userId,
      period_days: dto.period_days,
      lawful_basis: dto.lawful_basis,
      basis_reason: dto.basis_reason,
    });
    const at = { tenant_id: actor.tenantId, organization_id: schoolId };
    return this.prisma.$transaction(async (tx) => {
      await lockStillHolding(tx, actor, schoolId, DRAFT);
      const { stored, latest } = await beforeWrite(async () => {
        const prior = await tx.sync_retention_rules.findFirst({
          where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        });
        return {
          stored: replayOrRefuse(
            prior && { ...prior, request_digest: prior.request_digest ?? '' },
            digest,
          ),
          latest: await tx.sync_retention_rules.findFirst({
            where: at,
            orderBy: { version: 'desc' },
            select: { version: true },
          }),
        };
      });
      if (stored) return ruleView(stored);
      const row = await tx.sync_retention_rules.create({
        data: {
          ...at,
          version: (latest?.version ?? 0) + 1,
          period_days: dto.period_days,
          lawful_basis: dto.lawful_basis,
          basis_reason: dto.basis_reason,
          state: 'draft',
          drafted_by: actor.userId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeRuleAudit(tx, actor, row, 'CREATE');
      return ruleView(row);
    });
  }

  async publish(
    dto: PublishRetentionRuleDto,
    actor: RuleActor,
    schoolId: string,
  ) {
    const at = { tenant_id: actor.tenantId, organization_id: schoolId };
    return this.prisma.$transaction(async (tx) => {
      const now = await lockStillHolding(tx, actor, schoolId, PUBLISH);
      const row = await beforeWrite(async () => {
        const found = await tx.sync_retention_rules.findFirst({
          where: { ...at, id: dto.rule_id },
        });
        if (!found) throw new NotFoundException('Record not found');
        if (found.drafted_by === actor.userId)
          throw changed('Another person must publish this draft');
        const mine =
          found.state === 'live' && found.approved_by === actor.userId;
        if (
          found.version !== dto.reviewed_version ||
          (found.state !== 'draft' && !mine)
        )
          throw changed('The rule changed since it was reviewed');
        return found;
      });
      // The same publication sent again: the rule this person made live.
      if (row.state === 'live') return ruleView(row);
      const live = await tx.sync_retention_rules.findFirst({
        where: { ...at, state: 'live' },
      });
      if (live) {
        const ended = await tx.sync_retention_rules.update({
          where: { id: live.id },
          data: {
            state: 'ended',
            valid_to: now,
            terminated_by: actor.userId,
            terminate_reason: 'Superseded by a newer version',
          },
        });
        await writeRuleAudit(tx, actor, ended, 'UPDATE');
      }
      const updated = await tx.sync_retention_rules.update({
        where: { id: row.id },
        data: {
          state: 'live',
          approved_by: actor.userId,
          approved_at: now,
          valid_from: now,
        },
      });
      await writeRuleAudit(tx, actor, updated, 'UPDATE');
      return ruleView(updated);
    });
  }

  async terminate(
    dto: TerminateRetentionRuleDto,
    actor: RuleActor,
    schoolId: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const now = await lockStillHolding(tx, actor, schoolId, DRAFT);
      const row = await beforeWrite(async () => {
        const live = await tx.sync_retention_rules.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: schoolId,
            state: 'live',
          },
        });
        if (!live) throw changed('No published rule to end');
        // The version the person saw: a newer rule is never ended unseen.
        if (live.version !== dto.reviewed_version)
          throw changed('The rule changed since it was reviewed');
        return live;
      });
      const updated = await tx.sync_retention_rules.update({
        where: { id: row.id },
        data: {
          state: 'ended',
          valid_to: now,
          terminated_by: actor.userId,
          terminate_reason: dto.reason,
        },
      });
      await writeRuleAudit(tx, actor, updated, 'UPDATE');
    });
    return this.stateView(actor, schoolId);
  }

  async stateView(actor: RuleActor, schoolId: string) {
    const at = { tenant_id: actor.tenantId, organization_id: schoolId };
    const [versions, live] = await Promise.all([
      this.prisma.sync_retention_rules.findMany({
        where: at,
        orderBy: { version: 'desc' },
        take: 100,
      }),
      this.prisma.sync_retention_rules.findFirst({
        where: { ...at, state: 'live' },
      }),
    ]);
    return {
      live: live ? ruleView(live) : null,
      versions: versions.map(ruleView),
    };
  }
}
