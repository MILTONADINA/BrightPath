import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';
import { LOSS_ROLES, lockLossCopy, readLossFact } from './library-loss.helper';

/**
 * US-23.7 / FR-018. A review is a second, append-only fact (version 2) by an
 * actor who is not the recorder. `dismissed` returns the copy to circulation
 * (a custody `restored` event); `confirmed` keeps it out of circulation. A loss
 * is reviewed once: a later decision would be a second version of the same
 * finding, which this contract does not allow, so it is refused (409).
 */
export async function reviewLibraryLoss(
  prisma: PrismaService,
  args: {
    tenantId: string;
    actorUserId: string;
    lossId: string;
    decision: 'confirmed' | 'dismissed';
    intentId: string;
  },
) {
  const { tenantId, actorUserId, lossId, decision } = args;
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
          operation: 'loss.review',
          intentId: args.intentId,
        },
        libraryIntentDigest('loss.review', { loss_id: lossId, decision }),
        async () => {
          if (recorded.recorded_by === actorUserId) {
            throw new ForbiddenException(
              'Reviewer must differ from the recorder',
            );
          }
          const reviewed = await tx.library_loss_facts.findFirst({
            where: { loss_id: lossId, tenant_id: tenantId, event: 'reviewed' },
            select: { id: true },
          });
          if (reviewed) throw new ConflictException('Loss is already reviewed');
          const copy = await lockLossCopy(
            tx,
            recorded.copy_id,
            tenantId,
            scope,
          );
          if (decision === 'dismissed') {
            await restoreCopy(tx, copy, tenantId, actorUserId);
          }
          const reviewId = randomUUID();
          const fact = await tx.library_loss_facts.create({
            data: {
              id: reviewId,
              loss_id: lossId,
              version: 2,
              event: 'reviewed',
              kind: recorded.kind,
              decision,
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
            changes: { operation: 'loss.review', decision },
          });
          return fact;
        },
        (id) => readLossFact(tx, id, tenantId),
      );
    })
    .catch((err: unknown) => {
      // The (loss_id, version) unique key decides a review race; the loser is a
      // conflict, never a second review.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException('Loss is already reviewed');
      }
      throw err;
    });
}

/** Returns a lost or damaged copy to circulation by compare-and-set. */
async function restoreCopy(
  tx: Prisma.TransactionClient,
  copy: {
    id: string;
    organization_id: string;
    status: string;
    custody_version: number;
    condition: string;
  },
  tenantId: string,
  actorUserId: string,
): Promise<void> {
  if (copy.status !== 'lost' && copy.status !== 'damaged') {
    throw new ConflictException('Copy is not under a loss');
  }
  const nextVersion = copy.custody_version + 1;
  const claimed = await tx.library_copies.updateMany({
    where: {
      id: copy.id,
      tenant_id: tenantId,
      organization_id: copy.organization_id,
      status: copy.status,
      custody_version: copy.custody_version,
    },
    data: {
      status: 'available',
      custody_version: nextVersion,
      updated_at: new Date(),
    },
  });
  if (claimed.count !== 1) {
    throw new ConflictException('Copy custody changed; reload and retry');
  }
  await tx.library_copy_custody.create({
    data: {
      tenant_id: tenantId,
      copy_id: copy.id,
      version: nextVersion,
      event: 'restored',
      condition: copy.condition,
      recorded_by: actorUserId,
    },
  });
}
