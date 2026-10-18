import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  planLossCustody,
  planLossRecord,
  planLossReview,
  type LibraryCustodyState,
  type LibraryLossKind,
} from '../common/graph-library-policy-helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import { logLibraryDenial } from './library-observability.helper';
import type {
  RecordLibraryLossDto,
  ReviewLibraryLossDto,
} from './dto/library.dto';
import {
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
  LibraryActor,
  LibraryClient,
  LibraryCtx,
  LibraryTx,
  appendLibraryAudit,
  assertLibraryActor,
  libraryConflict,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
  runLibraryIntent,
} from './library-core.helper';
import { casCopyTransition } from './library-custody.helper';

// ---------------------------------------------------------------------------
// Losses (BP-LIBRARY-LOSS-001): an explicit human fact, versioned, never inferred.
// ---------------------------------------------------------------------------

function lossNotFound(): NotFoundException {
  return new NotFoundException('Loss record not found');
}

/** The most recent versions of a loss that one response carries. */
const LOSS_VERSIONS_SHOWN = 100;

function readLoss(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const loss = await client.library_losses.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!loss) throw lossNotFound();
    const versions = await client.library_loss_versions.findMany({
      where: {
        loss_id: id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      // Newest first, so a loss reviewed past the bound drops its OLDEST
      // versions, never the latest one the caller must act on.
      orderBy: { version: 'desc' },
      take: LOSS_VERSIONS_SHOWN,
    });
    versions.reverse();
    return {
      id: loss.id,
      organization_id: loss.organization_id,
      copy_id: loss.copy_id,
      loan_id: loss.loan_id,
      latest_version: loss.latest_version,
      state: loss.state,
      versions: versions.map((v) => ({
        version: v.version,
        kind: v.kind,
        notes: v.notes,
        recorded_by: v.recorded_by,
        reviewed_by: v.reviewed_by,
        supersedes_version: v.supersedes_version,
      })),
    };
  });
}

export function recordLibraryLoss(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: RecordLibraryLossDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.loss.record',
    );
    const found = await prisma.library_copies.findFirst({
      where: {
        id: dto.copy_id,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.loss.record', actor, 'Copy not found');
    }
    // A loss is only ever recorded by this explicit human operation: no job, due
    // date or missing return reaches this function; the kernel decision below is
    // the gate that refuses every other trigger (FR-018).
    const recording = planLossRecord({
      trigger: 'HUMAN_OPERATION',
      kind: dto.kind,
    });
    if (!recording.ok) {
      throw new ForbiddenException({
        code: `LIBRARY.LOSS.${recording.reason}`,
        message: 'A loss is recorded only by a person.',
      });
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.loss.record',
        input: {
          copy_id: dto.copy_id,
          loan_id: dto.loan_id,
          kind: dto.kind,
          notes: dto.notes,
        },
      },
      async (tx) => {
        const copy = await tx.library_copies.findFirst({
          where: {
            id: dto.copy_id,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!copy) {
          throw libraryNotFound(
            'library.loss.record',
            actor,
            'Copy not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        const loan = dto.loan_id
          ? await tx.library_loans.findFirst({
              where: {
                id: dto.loan_id,
                copy_id: copy.id,
                tenant_id: actor.tenantId,
                organization_id: organizationId,
              },
            })
          : null;
        if (dto.loan_id && !loan) {
          throw libraryNotFound(
            'library.loss.record',
            actor,
            'Loan not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        const loss = await tx.library_losses.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            copy_id: copy.id,
            loan_id: loan?.id ?? null,
          },
        });
        // The custody evidence at the moment of the report survives every later correction.
        await tx.library_loss_versions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            loss_id: loss.id,
            version: 1,
            kind: dto.kind,
            notes: dto.notes,
            recorded_by: actor.userId,
            custody_evidence: {
              copy_state: copy.custody_state,
              copy_version: copy.version,
              loan_id: loan?.id ?? null,
              loan_open: loan ? loan.returned_at === null : false,
            },
            intent_id: dto.intent_id,
          },
        });
        if (dto.kind === 'LOST') {
          const moved = await casCopyTransition(tx, ctx, {
            copy,
            event: 'LOSS',
            from: ['AVAILABLE', 'ON_LOAN'],
            to: 'LOST',
            reference: { kind: 'LOSS', id: loss.id },
          });
          if (!moved) {
            // Reserved, already lost/retired, or moved by a concurrent claim: refuse.
            // The whole transaction rolls back, so no loss or version is recorded.
            throw libraryConflict(
              'LIBRARY.LOSS.COPY_NOT_LOSSABLE',
              'This copy cannot be marked lost right now. Release its reservation or reload it.',
            );
          }
        }
        await appendLibraryAudit(
          tx,
          ctx,
          'library.loss.recorded',
          'library_loss',
          loss.id,
          { kind: dto.kind },
        );
        return libraryOk(
          await readLoss(tx, actor.tenantId, organizationId, loss.id),
          loss.id,
        );
      },
      (client, id) => readLoss(client, actor.tenantId, organizationId, id),
    );
  });
}

/**
 * Custody follows the corrected loss fact (FR-018, planLossCustody): a loss
 * corrected away from LOST returns an unloaned copy to circulation, and one
 * corrected to LOST marks the copy lost, through the same compare-and-set every
 * transition uses. A confirmation moves nothing. Runs inside the review's
 * transaction, so a refusal leaves no new loss version behind.
 */
function applyLossCustody(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    lossId: string;
    priorKind: LibraryLossKind;
    newKind: LibraryLossKind;
  },
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const scoped = {
      tenant_id: ctx.actor.tenantId,
      organization_id: ctx.organizationId,
    };
    const loss = await tx.library_losses.findFirst({
      where: { id: args.lossId, ...scoped },
      select: { copy_id: true },
    });
    const copy = loss
      ? await tx.library_copies.findFirst({
          where: { id: loss.copy_id, ...scoped },
        })
      : null;
    if (!copy) return;
    const openLoan = await tx.library_loans.findFirst({
      where: { copy_id: copy.id, ...scoped, returned_at: null },
      select: { id: true },
    });
    const custody = planLossCustody({
      priorKind: args.priorKind,
      newKind: args.newKind,
      copyState: copy.custody_state as LibraryCustodyState,
      hasOpenLoan: openLoan !== null,
    });
    if (custody.action === 'NONE') return;
    const moved =
      custody.action !== 'REFUSE' &&
      (await casCopyTransition(tx, ctx, {
        copy,
        event: custody.event,
        from: custody.action === 'RESTORE' ? [custody.from] : custody.from,
        to: custody.action === 'RESTORE' ? custody.to : 'LOST',
        reference: { kind: 'LOSS', id: args.lossId },
      }));
    if (!moved) {
      throw libraryConflict(
        'LIBRARY.LOSS.COPY_NOT_LOSSABLE',
        'This copy cannot be marked lost right now. Release its reservation or reload it.',
      );
    }
  });
}

export function reviewLibraryLoss(
  prisma: PrismaService,
  actor: LibraryActor,
  lossId: string,
  dto: ReviewLibraryLossDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.loss.review',
    );
    const found = await prisma.library_losses.findFirst({
      where: {
        id: lossId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_lossesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound(
        'library.loss.review',
        actor,
        'Loss record not found',
      );
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.loss.review',
        input: {
          lossId,
          expected_version: dto.expected_version,
          decision: dto.decision,
          corrected_kind: dto.corrected_kind,
          notes: dto.notes,
        },
      },
      async (tx) => {
        const prior = await tx.library_loss_versions.findFirst({
          where: {
            loss_id: lossId,
            version: dto.expected_version,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!prior) {
          return libraryLost(
            'LIBRARY.LOSS.VERSION_STALE',
            'This loss record changed since you opened it. Reload it and review again.',
          );
        }
        const plan = planLossReview({
          prior: {
            version: prior.version,
            kind: prior.kind as LibraryLossKind,
            recordedBy: prior.recorded_by,
            custodyEvidence: prior.custody_evidence as Record<string, unknown>,
          },
          reviewer: actor.userId,
          decision: dto.decision,
          correctedKind: dto.corrected_kind,
        });
        if (!plan.ok) {
          if (plan.reason === 'REVIEWER_CONFLICT') {
            logLibraryDenial(
              'library.loss.review',
              'SEPARATION_OF_DUTIES',
              actor.tenantId,
              organizationId,
            );
            throw new ForbiddenException({
              code: 'LIBRARY.LOSS.REVIEWER_CONFLICT',
              message: 'The person who recorded a loss cannot review it.',
            });
          }
          throw libraryUnprocessable(
            'LIBRARY.LOSS.CORRECTION_REQUIRED',
            'A correction needs the corrected kind.',
          );
        }
        const moved = await tx.library_losses.updateMany({
          where: {
            id: lossId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            latest_version: dto.expected_version,
          },
          data: {
            latest_version: { increment: 1 },
            state: dto.decision === 'CORRECT' ? 'CORRECTED' : 'REVIEWED',
            updated_at: new Date(),
          },
        });
        if (moved.count === 0) {
          return libraryLost(
            'LIBRARY.LOSS.VERSION_STALE',
            'This loss record changed since you opened it. Reload it and review again.',
          );
        }
        await tx.library_loss_versions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            loss_id: lossId,
            version: plan.nextVersion,
            kind: plan.kind,
            notes: dto.notes,
            recorded_by: prior.recorded_by,
            reviewed_by: actor.userId,
            review_decision: dto.decision,
            supersedes_version: plan.supersedesVersion,
            custody_evidence: {
              prior: plan.priorEvidenceRetained as Prisma.InputJsonObject,
            },
            intent_id: dto.intent_id,
          },
        });
        await applyLossCustody(tx, ctx, {
          lossId,
          priorKind: prior.kind as LibraryLossKind,
          newKind: plan.kind,
        });
        await appendLibraryAudit(
          tx,
          ctx,
          dto.decision === 'CORRECT'
            ? 'library.loss.corrected'
            : 'library.loss.reviewed',
          'library_loss',
          lossId,
          { version: plan.nextVersion },
        );
        return libraryOk(
          await readLoss(tx, actor.tenantId, organizationId, lossId),
          lossId,
        );
      },
      (client, id) => readLoss(client, actor.tenantId, organizationId, id),
    );
  });
}
