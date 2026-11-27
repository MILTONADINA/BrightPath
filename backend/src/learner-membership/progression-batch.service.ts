import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import {
  LearnerMembershipBatchDto,
  LearnerMembershipPageQueryDto,
} from './dto/learner-membership.dto';
import { runMembershipEffect } from './learner-membership-errors.helper';
import {
  LearnerMembershipScope,
  LearnerMembershipScopeService,
} from './learner-membership-scope.service';
import { applyBatchItem } from './progression-batch-item.helper';
import { register, requireBatch, view } from './progression-batch-store.helper';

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

  async create(
    tenantId: string,
    actorId: string,
    dto: LearnerMembershipBatchDto,
  ) {
    const scope = await this.scopes.resolve(
      tenantId,
      actorId,
      'progression.batch.apply',
    );
    const digest = idempotencyFingerprint('progression-batch-create', {
      organization_id: scope.organizationId,
      items: dto.items.map((item) => [item.decision_id, item.item_intent_id]),
    });
    const batchId = await runMembershipEffect(
      this.prisma,
      'progression-batch-create',
      [tenantId, dto.intent_id],
      (tx) => register(tx, scope, dto, digest),
    );
    return this.run(scope, batchId);
  }

  async resume(tenantId: string, actorId: string, batchId: string) {
    const scope = await this.scopes.resolve(
      tenantId,
      actorId,
      'progression.batch.apply',
    );
    await requireBatch(this.prisma, scope, batchId);
    return this.run(scope, batchId);
  }

  async get(tenantId: string, actorId: string, batchId: string) {
    const scope = await this.scopes.resolve(
      tenantId,
      actorId,
      'progression.batch.apply',
    );
    await requireBatch(this.prisma, scope, batchId);
    return view(this.prisma, scope, batchId);
  }

  async list(
    tenantId: string,
    actorId: string,
    query: LearnerMembershipPageQueryDto,
  ) {
    const scope = await this.scopes.resolve(
      tenantId,
      actorId,
      'progression.batch.apply',
    );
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
      data: page.map((row) => ({
        ...row,
        created_at: row.created_at.toISOString(),
      })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      complete: rows.length <= limit,
    };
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
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          batch_id: batchId,
          outcome: null,
        },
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
    const report = await view(this.prisma, scope, batchId);
    await this.prisma.progression_batches.updateMany({
      where: {
        id: batchId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      data: { status: report.status },
    });
    return report;
  }
}
