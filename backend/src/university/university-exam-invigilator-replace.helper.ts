import { NotFoundException } from '@nestjs/common';
import type {
  university_exam_invigilator_transitions,
  university_exam_invigilators,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The replacement body (FR-011): the `replace` transition retiring the old
 * assignment and the assignment created for the replacement staff. The first
 * write and an intent replay both answer through it (feature 87: "Duplicate
 * request | Idempotency key | Same result").
 */
export function replacementView(
  replaced: university_exam_invigilator_transitions,
  replacement: university_exam_invigilators,
) {
  return { replaced, replacement };
}

/**
 * Rebuild a replayed replacement from the stored rows. The replacement was
 * created in the transaction that appended `replaced`, so it is the earliest
 * assignment replacing that invigilator created at or after the transition
 * (a later correction and re-replacement creates a later one). Nothing is
 * written.
 *
 * The answer is the first write's (feature 87: "Duplicate request |
 * Idempotency key | Same result"), not the assignment's current state. Only
 * `lifecycle_status` and `lifecycle_version` change after creation, and only
 * through casInvigilatorStatus, which appends a transition recording the
 * prior state (`from_status`, `base_version`). The module keeps no audit row or
 * stored response for a replace, so the replacement's earliest transition is
 * the record of the state the first write answered; with none it is unchanged.
 */
export async function readReplacement(
  prisma: PrismaService,
  tenantId: string,
  replaced: university_exam_invigilator_transitions,
) {
  const replacement = await prisma.university_exam_invigilators.findFirst({
    where: {
      tenant_id: tenantId,
      replaces_invigilator_id: replaced.invigilator_id,
      created_at: { gte: replaced.created_at },
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
  });
  if (!replacement) {
    throw new NotFoundException('Replacement assignment not found');
  }
  const firstMove =
    await prisma.university_exam_invigilator_transitions.findFirst({
      where: { tenant_id: tenantId, invigilator_id: replacement.id },
      orderBy: [{ base_version: 'asc' }],
    });
  return replacementView(
    replaced,
    firstMove?.invigilator_id === replacement.id
      ? {
          ...replacement,
          lifecycle_status: firstMove.from_status,
          lifecycle_version: firstMove.base_version,
        }
      : replacement,
  );
}
