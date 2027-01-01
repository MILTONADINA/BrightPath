import { Injectable, NotFoundException } from '@nestjs/common';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { randomUUID } from 'node:crypto';
import { retentionIntent } from './retention-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  DraftRetentionRuleDto,
  PublishRetentionRuleDto,
  TerminateRetentionRuleDto,
} from './dto/retention-rule.dto';
import {
  lockStillHolding,
  retentionState,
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
    const at = { tenant_id: actor.tenantId, organization_id: schoolId };
    return this.prisma.$transaction(async (tx) => {
      await lockStillHolding(tx, actor, schoolId, DRAFT);
      const intent = await retentionIntent(tx, actor, schoolId, 'draft', dto);
      if (intent.prior) {
        const row = await tx.sync_retention_rules.findFirstOrThrow({
          where: { ...at, id: intent.prior, drafted_by: actor.userId },
        });
        return ruleView(row);
      }
      const latest = await beforeWrite(async () =>
        tx.sync_retention_rules.findFirst({
          where: at,
          orderBy: { version: 'desc' },
          select: { version: true },
        }),
      );
      const id = randomUUID();
      await intent.record(id);
      const row = await tx.sync_retention_rules.create({
        data: {
          ...at,
          id,
          version: (latest?.version ?? 0) + 1,
          period_days: dto.period_days,
          lawful_basis: dto.lawful_basis,
          basis_reason: dto.basis_reason,
          state: 'draft',
          drafted_by: actor.userId,
          intent_id: dto.intent_id,
          request_digest: intent.digest,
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
      const intent = await retentionIntent(tx, actor, schoolId, 'publish', dto);
      if (intent.prior) {
        const published = await tx.sync_retention_rules.findFirstOrThrow({
          where: { ...at, id: intent.prior, approved_by: actor.userId },
        });
        return ruleView(published);
      }
      const row = await beforeWrite(async () => {
        const found = await tx.sync_retention_rules.findFirst({
          where: at,
          orderBy: { version: 'desc' },
        });
        if (!found) throw new NotFoundException('Record not found');
        if (!found.drafted_by || found.drafted_by === actor.userId)
          throw changed('Another person must publish this draft');
        if (
          found.id !== dto.rule_id ||
          found.version !== dto.reviewed_version ||
          found.state !== 'draft'
        )
          throw changed('The rule changed since it was reviewed');
        return found;
      });
      const live = await tx.sync_retention_rules.findFirst({
        where: { ...at, state: 'live' },
      });
      await intent.record(row.id);
      if (live) {
        const ended = await tx.sync_retention_rules.update({
          where: { ...at, id: live.id, state: 'live' },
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
        where: {
          ...at,
          id: row.id,
          state: 'draft',
          version: dto.reviewed_version,
        },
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
    const at = { tenant_id: actor.tenantId, organization_id: schoolId };
    return this.prisma.$transaction(async (tx) => {
      const now = await lockStillHolding(tx, actor, schoolId, DRAFT);
      const intent = await retentionIntent(
        tx,
        actor,
        schoolId,
        'terminate',
        dto,
      );
      if (intent.prior) return retentionState(tx, actor, schoolId);
      const row = await beforeWrite(async () => {
        const live = await tx.sync_retention_rules.findFirst({
          where: { ...at, state: 'live' },
        });
        if (!live) throw changed('No published rule to end');
        // The version the person saw: a newer rule is never ended unseen.
        if (live.version !== dto.reviewed_version)
          throw changed('The rule changed since it was reviewed');
        return live;
      });
      await intent.record(row.id);
      const updated = await tx.sync_retention_rules.update({
        where: {
          ...at,
          id: row.id,
          state: 'live',
          version: dto.reviewed_version,
        },
        data: {
          state: 'ended',
          valid_to: now,
          terminated_by: actor.userId,
          terminate_reason: dto.reason,
        },
      });
      await writeRuleAudit(tx, actor, updated, 'UPDATE');
      return retentionState(tx, actor, schoolId);
    });
  }

  async stateView(actor: RuleActor, schoolId: string) {
    return retentionState(this.prisma, actor, schoolId);
  }
}
