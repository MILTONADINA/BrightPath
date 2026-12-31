import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { holdsLivePlatformOperator } from '../../auth/role-grants/role-grant.resolver';

export async function withdrawType(
  tx: Prisma.TransactionClient,
  actor: string,
  event_type: string,
  reason?: string,
) {
  if (!(await holdsLivePlatformOperator(tx, actor)))
    throw new ForbiddenException();
  const types = tx.webhook_event_types;
  const where = { event_type, approved_at: { not: null } };
  const row = await types.findFirst({ where });
  if (!row) throw new ConflictException('Not published');
  if (reason !== undefined) {
    if (
      row.withdrawal_requested_by === actor &&
      row.withdrawal_reason === reason
    )
      return { state: row.withdrawn_at ? 'withdrawn' : 'requested' };
    const result = await types.updateMany({
      where: { ...where, withdrawal_requested_by: null, withdrawn_at: null },
      data: {
        withdrawal_requested_by: actor,
        withdrawal_requested_at: new Date(),
        withdrawal_reason: reason,
      },
    });
    if (!result.count) throw new ConflictException('Already requested');
    return { state: 'requested' };
  }
  if (!row.withdrawal_requested_by)
    throw new ConflictException('Request required');
  if (row.withdrawal_requested_by === actor)
    throw new ForbiddenException('Independent operator required');
  if (row.withdrawn_by === actor) return { state: 'withdrawn' };
  const result = await types.updateMany({
    where: {
      ...where,
      withdrawal_requested_by: row.withdrawal_requested_by,
      withdrawn_at: null,
    },
    data: { withdrawn_by: actor, withdrawn_at: new Date() },
  });
  if (!result.count) throw new ConflictException('Already withdrawn');
  return { state: 'withdrawn' };
}
