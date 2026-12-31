import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { resolveFeeCalendar } from '../../finance/fee-calendar.helper';
import {
  FeeAuthorityLost,
  feePrewrite,
  requireFeeWriteGrant,
} from '../../finance/fee-write-grant.helper';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameIntent,
  semanticDigest,
} from '../finance-collection-intent.helper';
import { writeFinanceCollectionAudit } from '../fee-policy/finance-collection-audit.helper';
import {
  assertLatestVersion,
  assertLinesMatchTerm,
  captureCohort,
  cohortDigest,
  computeDueDate,
  itemIdsForGrade,
  itemIntentId,
  loadPublishedVersion,
} from './finance-obligation-capture.helper';
import {
  decideBatchItem,
  type IssueContext,
} from './finance-obligation-issue.helper';
import {
  decidePayer,
  type FinanceObligationPayerSource,
} from './finance-obligation-payer.helper';
import type { BatchRow } from './finance-obligation-read.helper';
import type { FinanceObligationBatchCreateDto } from './finance-obligation-batch.dto';

const logger = new Logger('finance.obligation.batch');

/** Items decided per request; one transaction per item (bounded chunks). */
export const OBLIGATION_CHUNK = 50;

export interface ObligationActor {
  tenantId: string;
  scope: ActorOrganizationScope;
  actorId: string;
}

const dateOnly = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/**
 * Capture once: replay returns the frozen batch of this intent and never
 * recaptures a different cohort (BP-BLUEPRINT-0252-R01-AC-001). A new intent
 * freezes the version, the school-local issue and due dates, and every
 * learner of the live cohort as a pending item with its own intent id.
 */
export async function captureBatch(
  prisma: PrismaService,
  payers: FinanceObligationPayerSource,
  actor: ObligationActor,
  dto: FinanceObligationBatchCreateDto,
) {
  const { tenantId, scope } = actor;
  const digest = semanticDigest('finance.obligation.batch.create', {
    fee_policy_version_id: dto.fee_policy_version_id,
    term_id: dto.term_id ?? null,
  });
  const issueDate = await resolveTenantLocalDate(prisma, tenantId);
  return withNaturalKeyLock(
    prisma,
    'finance-obligation-batches',
    [tenantId],
    (tx) =>
      feePrewrite(async (writing) => {
        const replay = await tx.finance_obligation_batches.findFirst({
          where: {
            tenant_id: tenantId,
            intent_id: dto.intent_id,
            organization_id: { in: scope.organizationIds },
          },
        });
        if (replay) {
          assertSameIntent(replay.semantic_digest, digest);
          await requireFeeWriteGrant(
            tx,
            tenantId,
            replay.organization_id,
            actor.actorId,
            'finance.invoice.issue',
            replay.created_by,
          );
          return replay;
        }
        const version = await loadPublishedVersion(
          tx,
          tenantId,
          scope,
          dto.fee_policy_version_id,
        );
        await assertLatestVersion(tx, tenantId, version);
        const termId = dto.term_id ?? null;
        await resolveFeeCalendar(tx, {
          tenantId,
          organizationId: version.organizationId,
          academicYearId: version.academicYearId,
          termId,
        });
        assertLinesMatchTerm(version.lines, termId);
        const dueDate = computeDueDate(
          issueDate,
          version.dueRule,
          version.dueOffset,
        );
        const members = await captureCohort(tx, tenantId, version, termId);
        const linkages = await payers.linkagesFor(
          tenantId,
          version.organizationId,
          members.map((m) => m.student_id),
        );
        const batchId = randomUUID();
        await requireFeeWriteGrant(
          tx,
          tenantId,
          version.organizationId,
          actor.actorId,
          'finance.invoice.issue',
        );
        const now = new Date();
        writing();
        const batch = await tx.finance_obligation_batches.create({
          data: {
            id: batchId,
            tenant_id: tenantId,
            organization_id: version.organizationId,
            intent_id: dto.intent_id,
            semantic_digest: digest,
            fee_policy_version_id: version.id,
            academic_year_id: version.academicYearId,
            term_id: termId,
            currency: version.currency,
            issue_date: dateOnly(issueDate),
            due_date: dateOnly(dueDate),
            cohort_digest: cohortDigest(members),
            item_count: members.length,
            status: members.length === 0 ? 'completed' : 'running',
            completed_at: members.length === 0 ? now : null,
            created_by: actor.actorId,
          },
        });
        if (members.length > 0) {
          await tx.finance_obligation_batch_items.createMany({
            data: members.map((member, index) => {
              const payer = decidePayer(linkages, member.student_id);
              return {
                tenant_id: tenantId,
                organization_id: version.organizationId,
                batch_id: batchId,
                sequence: index + 1,
                item_intent_id: itemIntentId(batchId, member.student_id),
                student_id: member.student_id,
                enrollment_id: member.enrollment_id,
                payer_ref: payer.payerRef,
                source_fee_item_ids: itemIdsForGrade(
                  version.lines,
                  member.grade_level_id,
                ),
                outcome: payer.refusal ? 'refused' : 'pending',
                refusal_reason: payer.refusal,
                decided_at: payer.refusal ? now : null,
              };
            }),
          });
        }
        await writeFinanceCollectionAudit(
          tx,
          {
            tenantId,
            actorId: actor.actorId,
            resourceType: 'FinanceObligationBatch',
            resourceId: batchId,
            action: 'finance.obligation.batch.started',
          },
          {
            organizationId: version.organizationId,
            operation: 'finance.obligation.batch.create',
            intentId: dto.intent_id,
          },
        );
        return batch;
      }),
  );
}

/**
 * Decide up to one chunk of pending items, each in its own transaction. A
 * failing item stays pending and visible as unfinished; it is never guessed
 * to be issued. When no item is pending the batch completes.
 */
export async function processPendingChunk(
  prisma: PrismaService,
  actor: ObligationActor,
  batch: BatchRow,
): Promise<void> {
  if (batch.status === 'completed') return;
  const version = await loadPublishedVersion(
    prisma,
    actor.tenantId,
    actor.scope,
    batch.fee_policy_version_id,
  );
  // A resumed batch meets the same line rules as a captured one.
  assertLinesMatchTerm(version.lines, batch.term_id);
  const ctx: IssueContext = {
    tenantId: actor.tenantId,
    actorId: actor.actorId,
    batch,
    version,
  };
  const pending = await prisma.finance_obligation_batch_items.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: batch.organization_id,
      batch_id: batch.id,
      outcome: 'pending',
    },
    select: { id: true },
    orderBy: { sequence: 'asc' },
    take: OBLIGATION_CHUNK,
  });
  for (const item of pending) {
    try {
      await prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, actor.tenantId);
        await requireFeeWriteGrant(
          tx,
          actor.tenantId,
          batch.organization_id,
          actor.actorId,
          'finance.invoice.issue',
          batch.created_by,
        );
        await decideBatchItem(tx, ctx, item.id);
      });
    } catch (error) {
      if (error instanceof FeeAuthorityLost) throw error;
      logger.warn(
        `item left pending: ${error instanceof Error ? error.name : 'unknown'}`,
      );
    }
  }
  await completeIfDone(prisma, actor, batch);
}

async function completeIfDone(
  prisma: PrismaService,
  actor: ObligationActor,
  batch: BatchRow,
) {
  const where = {
    tenant_id: actor.tenantId,
    organization_id: batch.organization_id,
    batch_id: batch.id,
    outcome: 'pending',
  };
  if ((await prisma.finance_obligation_batch_items.count({ where })) > 0)
    return;
  await prisma.$transaction(async (tx) => {
    await requireFeeWriteGrant(
      tx,
      actor.tenantId,
      batch.organization_id,
      actor.actorId,
      'finance.invoice.issue',
      batch.created_by,
    );
    const done = await tx.finance_obligation_batches.updateMany({
      where: {
        id: batch.id,
        tenant_id: actor.tenantId,
        organization_id: batch.organization_id,
        status: 'running',
      },
      data: {
        status: 'completed',
        completed_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (done.count === 1) {
      await writeFinanceCollectionAudit(tx, {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        resourceType: 'FinanceObligationBatch',
        resourceId: batch.id,
        action: 'finance.obligation.batch.completed',
      });
    }
  });
}
