import { Prisma } from '@prisma/client';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import type { AccessRequest } from './access-guard';
import {
  refuse,
  withAccessAuthority,
  type AccessActor,
} from './access-governance';
import { decisions, newest, newestPublished, scoped } from './access-store';

type Act = 'draft' | 'publication';

// Header and domain-intent retries must still belong to this actor and leaf.
// A pending edit does not supersede the published version; a withdrawal does.
export async function requireReadableReceipt(
  tx: Prisma.TransactionClient,
  actor: AccessActor,
  act: Act,
  id: string,
) {
  const match =
    act === 'draft'
      ? Prisma.sql`d.id=${id}::uuid AND d.drafter_id=${actor.userId}::uuid
        AND (pub.id IS NOT NULL OR ${newest})`
      : Prisma.sql`pub.id=${id}::uuid AND pub.actor_id=${actor.userId}::uuid`;
  const [row] = await tx.$queryRaw<{ readable: boolean }[]>(Prisma.sql`
    SELECT true AS readable FROM public.lms_access_drafts d
    LEFT JOIN (${decisions}) pub ON pub.tenant_id=d.tenant_id AND pub.organization_id=d.organization_id AND pub.draft_id=d.id
    WHERE ${scoped(actor)} AND ${match} AND ${newestPublished}
      AND (d.state='revoked' OR d.effective_until>statement_timestamp()) LIMIT 1`);
  if (!row?.readable) refuse('NAMED_APPROVER_REQUIRED');
}

export function accessReplay(act: Act): ReplayView {
  return async (prisma, tenantId, cached, context) => {
    const req = context?.switchToHttp().getRequest<AccessRequest>();
    const body =
      cached && typeof cached === 'object' && 'data' in cached
        ? cached.data
        : cached;
    if (
      !req?.accessActor ||
      req.accessActor.tenantId !== tenantId ||
      !body ||
      typeof body !== 'object' ||
      !('id' in body) ||
      typeof body.id !== 'string'
    )
      refuse('NAMED_APPROVER_REQUIRED');
    const id = body.id;
    return prisma.$transaction((tx) =>
      withAccessAuthority(
        tx,
        req.accessApprovers,
        req.accessActor,
        async () => {
          await requireReadableReceipt(tx, req.accessActor, act, id);
          return cached;
        },
      ),
    );
  };
}
