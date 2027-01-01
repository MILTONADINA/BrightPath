import { ConflictException } from '@nestjs/common';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';

/**
 * J081-AC8: a stored choice is answered only while it still stands. Guards run
 * before the interceptor, so sign-in, grant, second factor and acting school
 * are already read again; this is the record's own live read, in the caller's
 * tenant. A withdrawn or missing selection is refused, never answered as done.
 */
export const selectionReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
) => {
  const stored = cached as { id?: string; data?: { id?: string } } | null;
  const id = stored?.data?.id ?? stored?.id;
  const rows =
    tenantId && id
      ? await prisma.$queryRaw<{ withdrawn_at: Date | null }[]>`
          select withdrawn_at from school_option_selections
           where tenant_id = ${tenantId}::uuid and id = ${id}::uuid`
      : [];
  if (rows.length !== 1 || rows[0].withdrawn_at)
    throw new ConflictException('SELECTION_WITHDRAWN');
  return cached;
};
