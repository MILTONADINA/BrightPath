import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  examClockFor,
  type ExamClockProvenance,
} from './university-exam-clock.helper';

export interface InvigilatorRowRef {
  id: string;
  lifecycle_status: string;
  lifecycle_version: number;
}

export interface InvigilatorChange {
  operation: 'transition' | 'replace' | 'correct';
  toStatus: string;
  reason: string;
  actorUserId: string;
  intentId: string;
}

/**
 * Compare-and-set the assignment's status against the base version it was read
 * at. A concurrent or stale transition matches no row and is refused.
 */
export async function casInvigilatorStatus(
  tx: Prisma.TransactionClient,
  tenantId: string,
  row: InvigilatorRowRef,
  toStatus: string,
): Promise<void> {
  const moved = await tx.university_exam_invigilators.updateMany({
    where: {
      id: row.id,
      tenant_id: tenantId,
      lifecycle_version: row.lifecycle_version,
      lifecycle_status: row.lifecycle_status,
    },
    data: {
      lifecycle_status: toStatus,
      lifecycle_version: row.lifecycle_version + 1,
    },
  });
  if (moved.count !== 1) {
    throw new ConflictException(
      'Invigilator assignment changed; re-read it before transitioning',
    );
  }
}

/** Append the attributable transition for a row at its base version. */
export function appendInvigilatorTransition(
  tx: Prisma.TransactionClient,
  tenantId: string,
  row: InvigilatorRowRef,
  change: InvigilatorChange,
  clock: ExamClockProvenance,
) {
  return tx.university_exam_invigilator_transitions.create({
    data: {
      tenant_id: tenantId,
      invigilator_id: row.id,
      operation: change.operation,
      from_status: row.lifecycle_status,
      to_status: change.toStatus,
      base_version: row.lifecycle_version,
      resulting_version: row.lifecycle_version + 1,
      reason: change.reason.trim(),
      actor_user_id: change.actorUserId,
      intent_id: change.intentId,
      local_time: clock.registered_local_time,
      clock_timezone: clock.clock_timezone,
      transitioned_instant: clock.registered_instant,
    },
  });
}

/** Status change and its transition record commit together or not at all. */
export async function recordInvigilatorTransition(
  prisma: PrismaService,
  tenantId: string,
  row: InvigilatorRowRef,
  change: InvigilatorChange,
) {
  const clock = await examClockFor(prisma, tenantId);
  return prisma.$transaction(async (tx) => {
    await casInvigilatorStatus(tx, tenantId, row, change.toStatus);
    return appendInvigilatorTransition(tx, tenantId, row, change, clock);
  });
}
