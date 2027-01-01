import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import type { TertiaryProgressionDecisionDto } from './dto/tertiary-progression.dto';
import { requireTertiaryDuty } from './tertiary-authority.helper';
import { assertNotSelf } from './tertiary-db.helper';
import {
  scopeWhere,
  tertiaryNotFound,
  type TertiaryCtx,
} from './tertiary-scope.helper';

export async function requireProgressionDuty(
  tx: Prisma.TransactionClient,
  ctx: TertiaryCtx,
  dto: TertiaryProgressionDecisionDto,
  audit: AuditService,
) {
  await requireTertiaryDuty(
    tx,
    ctx,
    dto.kind === 'DISCONTINUATION'
      ? 'tertiary.progression.discontinue'
      : 'tertiary.progression.decide',
  );
  if (!isUUID(dto.learner_ref)) throw tertiaryNotFound('Learner');
  const learner = await tx.students.findFirst({
    where: { ...scopeWhere(ctx), id: dto.learner_ref, deleted_at: null },
    select: { profile_id: true },
  });
  if (!learner?.profile_id) throw tertiaryNotFound('Learner');
  await assertNotSelf(
    audit,
    ctx,
    learner.profile_id,
    'tertiary_progression_decision',
  );
  if (dto.learner_user_id && dto.learner_user_id !== learner.profile_id)
    throw tertiaryNotFound('Learner');
}
