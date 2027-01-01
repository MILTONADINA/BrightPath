import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type Db,
  TRANSPORT_SCHEMA,
  type TransportContext,
} from './transport-core.helper';
import { authorityRaced } from './transport-handover-authorities.helper';

export type HandoverActor = TransportContext & { sessionId: string | null };

export const handoverActor = (req: RoleScopedRequest): HandoverActor => ({
  userId: requestGrantPrincipalId(req),
  tenantId: requestTenantId(req),
  sessionId: req.user.sessionId ?? null,
});

export async function authoritySchool(
  db: Db,
  tenant_id: string,
  schools: string[],
  id: string,
) {
  const row = await db.transport_handover_authorities.findFirst({
    where: { id, tenant_id, organization_id: { in: schools } },
    select: { organization_id: true },
  });
  if (!row) throw new NotFoundException('Handover authority not found');
  return row.organization_id;
}

export const handoverReplay: ReplayView = async (
  prisma,
  tenantId,
  cached,
  context,
) => {
  const req = context?.switchToHttp().getRequest<RoleScopedRequest>();
  if (!req) throw new ForbiddenException();
  const actor = handoverActor(req);
  // ResponseInterceptor wraps the authority in production. Preserve the
  // exact stored answer; only the lock key comes from the inner record.
  const record =
    cached &&
    typeof cached === 'object' &&
    'success' in cached &&
    'data' in cached
      ? cached.data
      : cached;
  if (
    actor.tenantId !== tenantId ||
    !record ||
    typeof record !== 'object' ||
    !('id' in record) ||
    typeof record.id !== 'string'
  )
    throw new ForbiddenException();
  const id = record.id;
  const schools = req.organizationScope?.organizationIds ?? [];
  return lockedAuthority(
    prisma,
    actor,
    () => authoritySchool(prisma, actor.tenantId, schools, id),
    async (tx, school) => {
      await authoritySchool(tx, actor.tenantId, [school], id);
      return cached;
    },
  );
};

export async function auditSchoolId(
  tx: Db,
  tenant_id: string,
  organization_id: string,
) {
  const school = await tx.schools.findFirst({
    where: { tenant_id, organization_id },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  return school.id;
}

/** FR-015.c: locate only the lock key outside the transaction. The caller
 * re-reads the record at that exact school after admission. The school lock
 * also serializes the overlap check with all other issues and revocations. */
export async function lockedAuthority<T>(
  prisma: PrismaService,
  ctx: HandoverActor,
  locate: () => Promise<string>,
  work: (tx: Db, school: string, now: Date) => Promise<T>,
): Promise<T> {
  const school = await beforeWrite(() =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, locate),
  );
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const now = await beforeWrite(async () => {
            await lockSchoolGrants(tx, ctx.tenantId, school);
            const at = await databaseNow(tx);
            if (!at) throw authorityRaced();
            // School grants use provider-session assurance, not a lifecycle
            // purpose. The shared query checks age against database time.
            const proof = await loadSessionElevation(
              tx,
              ctx.userId,
              ctx.sessionId,
            ).catch((error: unknown) => {
              if (
                error &&
                typeof error === 'object' &&
                'code' in error &&
                error.code === 'P2034'
              )
                throw error;
              throw new ForbiddenException();
            });
            if (
              !(await holdsCapability(
                ctx.tenantId,
                school,
                'transport.handover_authority.manage',
                ctx.userId,
                at,
                tx,
                proof !== null,
              ))
            ) {
              Logger.warn('handover_authority_grant_denied', 'Transport');
              throw new ForbiddenException();
            }
            return at;
          });
          return work(tx, school, now);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'P2002' || code === 'P2034') {
        const conflict = authorityRaced();
        if (isProvenNoEffect(error))
          Object.assign(conflict, { provenNoEffect: true });
        throw conflict;
      }
      throw error;
    }
  });
}
