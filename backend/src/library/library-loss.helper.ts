import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

/**
 * US-23.7 / BP-LIBRARY-LOSS-001 (FR-018). A loss or damage is recorded only by an
 * explicit operation against one copy at its current custody version. The copy
 * leaves circulation in the same transaction (status `lost` or `damaged`, a
 * custody event and a version step), and the recording fact is written once,
 * append-only. No due date, job or missing return reaches this path, and no
 * money is written: fines are a separate policy (FR-009, FR-015).
 */
export const LOSS_ROLES = ['admin', 'librarian'] as const;

export type LossKind = 'lost' | 'damaged';

/** Locks one copy in the caller's transaction and returns it inside the scope. */
export async function lockLossCopy(
  tx: Prisma.TransactionClient,
  copyId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.library_copies
    WHERE id = ${copyId}::uuid AND tenant_id = ${tenantId}::uuid
    FOR UPDATE
  `);
  if (!locked.length) throw new NotFoundException('Copy not found');
  const copy = await tx.library_copies.findFirst({
    where: {
      id: copyId,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!copy) throw new NotFoundException('Copy not found');
  return copy;
}

export async function readLossFact(
  tx: Prisma.TransactionClient,
  factId: string,
  tenantId: string,
) {
  return tx.library_loss_facts.findFirst({
    where: { id: factId, tenant_id: tenantId },
  });
}

export async function recordLibraryLoss(
  prisma: PrismaService,
  args: {
    tenantId: string;
    actorUserId: string;
    copyId: string;
    kind: LossKind;
    expectedVersion: number;
    borrowingId?: string;
    note?: string;
    intentId: string;
  },
) {
  const { tenantId, actorUserId, copyId, kind, expectedVersion } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...LOSS_ROLES,
  ]);
  return prisma.$transaction(async (tx) => {
    const copy = await lockLossCopy(tx, copyId, tenantId, scope);
    return runLibraryIntent(
      tx,
      {
        tenantId,
        organizationId: copy.organization_id,
        operation: 'loss.record',
        intentId: args.intentId,
      },
      libraryIntentDigest('loss.record', {
        copy_id: copyId,
        kind,
        expected_version: expectedVersion,
        borrowing_id: args.borrowingId ?? null,
        note: args.note ?? null,
      }),
      async () => {
        if (copy.status !== 'available') {
          throw new ConflictException('Copy is not available to record a loss');
        }
        if (copy.custody_version !== expectedVersion) {
          throw new ConflictException('Copy custody changed; reload and retry');
        }
        if (args.borrowingId) {
          const loan = await tx.library_borrowings.findFirst({
            where: {
              id: args.borrowingId,
              tenant_id: tenantId,
              copy_id: copyId,
            },
            select: { id: true },
          });
          if (!loan) throw new NotFoundException('Loan not found');
        }
        const nextVersion = expectedVersion + 1;
        const now = new Date();
        const claimed = await tx.library_copies.updateMany({
          where: {
            id: copyId,
            tenant_id: tenantId,
            organization_id: copy.organization_id,
            status: 'available',
            custody_version: expectedVersion,
          },
          data: { status: kind, custody_version: nextVersion, updated_at: now },
        });
        if (claimed.count !== 1) {
          throw new ConflictException('Copy custody changed; reload and retry');
        }
        await tx.library_copy_custody.create({
          data: {
            tenant_id: tenantId,
            copy_id: copyId,
            version: nextVersion,
            event: kind,
            condition: copy.condition,
            recorded_by: actorUserId,
          },
        });
        const lossId = randomUUID();
        const fact = await tx.library_loss_facts.create({
          data: {
            id: lossId,
            loss_id: lossId,
            version: 1,
            event: 'recorded',
            kind,
            copy_id: copyId,
            borrowing_id: args.borrowingId ?? null,
            note: args.note ?? null,
            recorded_by: actorUserId,
            tenant_id: tenantId,
            organization_id: copy.organization_id,
          },
        });
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: copy.organization_id,
          action: 'CREATE',
          resourceType: 'LibraryLoss',
          resourceId: fact.id,
          changes: { operation: 'loss.record', kind },
        });
        return fact;
      },
      (id) => readLossFact(tx, id, tenantId),
    );
  });
}
