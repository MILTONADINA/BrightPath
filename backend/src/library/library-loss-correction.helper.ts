import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';
import { LOSS_ROLES, lockLossCopy, readLossFact } from './library-loss.helper';
import type { LossKind } from './library-loss.helper';

/**
 * US-23.7 / BP-LIBRARY-LOSS-CORRECTION-001 (FR-018). A correction appends a new
 * loss or damage version that supersedes the latest version of one finding. It
 * carries the corrected kind, a reason and the correcting actor. The caller names
 * the version it read (base_version); if the finding has moved on, the correction
 * is refused as STALE_VERSION and appends nothing. Earlier versions, the recording
 * and the custody evidence are never rewritten. A correction is a fact only: it
 * moves no copy and writes no money.
 */
export async function correctLibraryLoss(
  prisma: PrismaService,
  args: {
    tenantId: string;
    actorUserId: string;
    lossId: string;
    baseVersion: number;
    kind: LossKind;
    reason: string;
    intentId: string;
  },
) {
  const { tenantId, actorUserId, lossId, baseVersion, kind, reason } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...LOSS_ROLES,
  ]);
  return prisma
    .$transaction(async (tx) => {
      const recorded = await tx.library_loss_facts.findFirst({
        where: {
          loss_id: lossId,
          tenant_id: tenantId,
          version: 1,
          ...requiredOrganizationRecordScopeWhere(scope),
        },
      });
      if (!recorded) throw new NotFoundException('Loss not found');
      return runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId: recorded.organization_id,
          operation: 'loss.correct',
          intentId: args.intentId,
        },
        libraryIntentDigest('loss.correct', {
          loss_id: lossId,
          base_version: baseVersion,
          kind,
          reason,
        }),
        async () => {
          const latest = await tx.library_loss_facts.findFirst({
            where: { loss_id: lossId, tenant_id: tenantId },
            orderBy: { version: 'desc' },
          });
          if (!latest || latest.version !== baseVersion) {
            throw new DomainException(
              ErrorCode.STALE_VERSION,
              'Loss version changed; reload and retry',
            );
          }
          if (latest.decision === 'dismissed') {
            throw new ConflictException(
              'Loss was dismissed; nothing to correct',
            );
          }
          const copy = await lockLossCopy(
            tx,
            recorded.copy_id,
            tenantId,
            scope,
          );
          if (copy.status !== 'lost' && copy.status !== 'damaged') {
            throw new ConflictException('Copy is not under a loss');
          }
          if (copy.status !== kind) {
            // The copy stays in step with the corrected finding: one custody
            // version, compare-and-set on the version the copy was read at.
            const nextVersion = copy.custody_version + 1;
            const claimed = await tx.library_copies.updateMany({
              where: {
                id: copy.id,
                tenant_id: tenantId,
                organization_id: copy.organization_id,
                custody_version: copy.custody_version,
              },
              data: {
                status: kind,
                custody_version: nextVersion,
                updated_at: new Date(),
              },
            });
            if (claimed.count !== 1) {
              throw new ConflictException(
                'Copy custody changed; reload and retry',
              );
            }
            await tx.library_copy_custody.create({
              data: {
                tenant_id: tenantId,
                copy_id: copy.id,
                version: nextVersion,
                event: kind,
                condition: copy.condition,
                recorded_by: actorUserId,
              },
            });
          }
          const correctionId = randomUUID();
          const fact = await tx.library_loss_facts.create({
            data: {
              id: correctionId,
              loss_id: lossId,
              version: baseVersion + 1,
              event: 'corrected',
              kind,
              decision: null,
              supersedes_version: baseVersion,
              reason,
              copy_id: recorded.copy_id,
              borrowing_id: recorded.borrowing_id,
              recorded_by: actorUserId,
              tenant_id: tenantId,
              organization_id: recorded.organization_id,
            },
          });
          await auditLibraryMutation(tx, {
            tenantId,
            actorUserId,
            schoolId: recorded.organization_id,
            action: 'UPDATE',
            resourceType: 'LibraryLoss',
            resourceId: lossId,
            changes: {
              operation: 'loss.correct',
              kind,
              version: String(baseVersion + 1),
            },
          });
          return fact;
        },
        (id) => readLossFact(tx, id, tenantId),
      );
    })
    .catch((err: unknown) => {
      // The (loss_id, version) unique key decides a correction race; the loser
      // read a version that is no longer the latest.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.STALE_VERSION,
          'Loss version changed; reload and retry',
        );
      }
      throw err;
    });
}
