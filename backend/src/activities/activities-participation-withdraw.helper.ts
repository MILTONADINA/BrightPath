import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LeafScope } from './activities-facts.port';
import {
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';

/**
 * FR-009 participation withdrawal, bound to withdraw_intent_id. A retry with the
 * same intent replays the committed withdrawal; a different intent on a
 * withdrawn participation is refused. Every query and write carries the tenant
 * and leaf organization predicates (FR-008; service_role bypasses RLS).
 */
export async function withdrawParticipationRecord(
  prisma: PrismaService,
  scope: LeafScope,
  actorUserId: string,
  participationId: string,
  intentId: string,
) {
  const scoped = {
    id: participationId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const row = await prisma.activity_participation_records.findFirst({
    where: scoped,
  });
  if (!row) throw new NotFoundException('Participation not found');
  if (row.withdraw_intent_id === intentId) return row;
  const alreadyWithdrawn = () =>
    new DomainException(
      ErrorCode.RESOURCE_ALREADY_EXISTS,
      'Participation is already withdrawn',
    );
  if (row.status === 'withdrawn') throw alreadyWithdrawn();
  const now = new Date();
  try {
    return await prisma.$transaction(async (tx) => {
      const moved = await tx.activity_participation_records.updateMany({
        where: { ...scoped, status: { not: 'withdrawn' } },
        data: {
          status: 'withdrawn',
          effective_to: now,
          withdraw_intent_id: intentId,
          updated_at: now,
        },
      });
      if (moved.count === 0) throw alreadyWithdrawn();
      await writeActivityAudit(tx, {
        scope,
        actorUserId,
        action: 'activity.participation.withdrawn',
        resourceType: 'activity_participation',
        resourceId: participationId,
        status: 'success',
        changes: { status: 'withdrawn' },
      });
      return tx.activity_participation_records.findFirst({ where: scoped });
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    throw new DomainException(
      ErrorCode.ACTIVITY_INTENT_CONFLICT,
      'Withdrawal intent is already bound to another participation',
    );
  }
}
