import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { LearnerMembershipBatchDto, LearnerMembershipPageQueryDto } from './dto/learner-membership.dto';
import {
  intentReusedWithDifferentRequest,
  membershipResourceNotFound,
  provenNoEffect,
  runMembershipEffect,
} from './learner-membership-errors.helper';
import { LearnerMembershipScope, LearnerMembershipScopeService } from './learner-membership-scope.service';
import { applyBatchItem, batchReport } from './progression-batch-item.helper';

const PAGE_DEFAULT = 25;
/** Items applied per chunk; each item is still its own transaction (NFR: no long transaction). */
const CHUNK = 25;

/**
 * Applies already approved per-learner decisions as a durable batch (FR-010,
 * FR-013, US-22.5). Registering the batch and its items is one transaction;
 * every item is then applied in its own transaction under its stable
 * `item_intent_id`, so an interruption leaves exactly the unapplied items
 * without an outcome and a resume re-runs only those. The applier never
 * approves: an item whose decision is not already approved fails on its own.
 */
@Injectable()
export class ProgressionBatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: LearnerMembershipScopeService,
  ) {}

  async create(tenantId: string, actorId: string, dto: LearnerMembershipBatchDto) {
    const scope = await this.scopes.resolve(tenantId, actorId, 'progression.batch.apply');
    const digest = idempotencyFingerprint('progression-batch-create', {
      organization_id: scope.organizationId,
      items: dto.items.map((item) => [item.decision_id, item.item_intent_id]),
    });
    const batchId = await runMembershipEffect(this.prisma, 'progression-batch-create', [tenantId, dto.intent_id], (tx) =>
      this.register(tx, scope, dto, digest),
    );
    return this.run(scope, batchId);
  }

  async resume(tenantId: string, actorId: string, batchId: string) {
    const scope = await this.scopes.resolve(tenantId, actorId, 'progression.batch.apply');
    await this.requireBatch(scope, batchId);
    return this.run(scope, batchId);
  }

  async get(tenantId: string, actorId: string, batchId: string) {
    const scope = await this.scopes.resolve(tenantId, actorId, 'progression.batch.apply');
    await this.requireBatch(scope, batchId);
    return this.view(scope, batchId);
  }

  async list(tenantId: string, actorId: string, query: LearnerMembershipPageQueryDto) {
    const scope = await this.scopes.resolve(tenantId, actorId, 'progression.batch.apply');
    const limit = Math.min(query.limit ?? PAGE_DEFAULT, 100);
    const rows = await this.prisma.progression_batches.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: { id: true, status: true, item_count: true, created_at: true },
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => ({ ...row, created_at: row.created_at.toISOString() })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      complete: rows.length <= limit,
    };
  }

  /** Registers the batch and every item with its stable identity, or replays an earlier registration. */
  private async register(
    tx: Prisma.TransactionClient,
    scope: LearnerMembershipScope,
    dto: LearnerMembershipBatchDto,
    digest: string,
  ): Promise<string> {
    const replay = await tx.progression_batches.findFirst({
      where: { tenant_id: scope.tenantId, intent_id: dto.intent_id },
      select: { id: true, organization_id: true, request_digest: true },
    });
    if (replay) {
      if (replay.request_digest !== digest || replay.organization_id !== scope.organizationId) {
        throw intentReusedWithDifferentRequest();
      }
      return replay.id;
    }
    const decisionIds = dto.items.map((item) => item.decision_id);
    const found = await tx.progression_decisions.count({
      where: { id: { in: decisionIds }, tenant_id: scope.tenantId, organization_id: scope.organizationId },
    });
    if (found !== new Set(decisionIds).size) throw membershipResourceNotFound();
    const reused = await tx.progression_batch_items.count({
      where: { tenant_id: scope.tenantId, item_intent_id: { in: dto.items.map((item) => item.item_intent_id) } },
    });
    if (reused > 0) throw intentReusedWithDifferentRequest();

    const batch = await tx.progression_batches.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        status: 'interrupted', // until every item has an outcome (derived; never process memory)
        item_count: dto.items.length,
        created_by: scope.actorId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
      select: { id: true },
    });
    await tx.progression_batch_items.createMany({
      data: dto.items.map((item, position) => ({
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        batch_id: batch.id,
        decision_id: item.decision_id,
        item_intent_id: item.item_intent_id,
        position,
      })),
    });
    return batch.id;
  }

  /**
   * Applies every item without an outcome, in position order and bounded
   * chunks, then persists the derived status. Items already settled are never
   * read for re-application; an unexpected failure stops the run and leaves the
   * rest without an outcome for the next resume.
   */
  private async run(scope: LearnerMembershipScope, batchId: string) {
    const attempted = new Set<string>();
    for (;;) {
      const pending = await this.prisma.progression_batch_items.findMany({
        where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, batch_id: batchId, outcome: null },
        orderBy: { position: 'asc' },
        take: CHUNK,
        select: { id: true, item_intent_id: true, decision_id: true },
      });
      const fresh = pending.filter((item) => !attempted.has(item.id));
      if (fresh.length === 0) break;
      assertMaterializationWithinLimit(
        attempted.size,
        fresh.length,
        'progression batch run',
      );
      for (const item of fresh) {
        attempted.add(item.id);
        await applyBatchItem(this.prisma, scope, item);
      }
    }
    const report = await this.view(scope, batchId);
    await this.prisma.progression_batches.updateMany({
      where: { id: batchId, tenant_id: scope.tenantId, organization_id: scope.organizationId },
      data: { status: report.status },
    });
    return report;
  }

  private async requireBatch(scope: LearnerMembershipScope, batchId: string) {
    const batch = await this.prisma.progression_batches.findFirst({
      where: { id: batchId, tenant_id: scope.tenantId, organization_id: scope.organizationId },
      select: { id: true },
    });
    if (!batch) throw provenNoEffect(membershipResourceNotFound());
  }

  private async view(scope: LearnerMembershipScope, batchId: string) {
    const items = await this.prisma.progression_batch_items.findMany({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, batch_id: batchId },
      orderBy: { position: 'asc' },
      take: 100,
      select: { decision_id: true, item_intent_id: true, effect_id: true, outcome: true, outcome_reason: true },
    });
    return batchReport(
      batchId,
      items.map((item) => ({
        ...item,
        effect_id: item.effect_id ?? null,
        outcome: item.outcome ?? null,
        outcome_reason: item.outcome_reason ?? null,
      })),
    );
  }
}
