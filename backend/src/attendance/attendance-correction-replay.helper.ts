// A cache hit bypasses the service, so a stored answer passes the same live read
// (rule 17): the row of this intent must be the caller's own, and the grant and
// second factor must hold now.
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  DECIDE_CAPABILITY,
  assertCorrectorNow,
  assertGrantNow,
  type CorrectionActor,
} from './attendance-correction-authority.helper';

export function correctionActor(req: AuthenticatedRequest): CorrectionActor {
  return {
    actorId: requestActorId(req),
    tenantId: requestTenantId(req),
    sessionId: req.user?.sessionId ?? null,
  };
}

function replayOf(context: ExecutionContext | undefined) {
  if (!context) throw new ForbiddenException();
  const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
  const body = req.body as { intent_id?: unknown };
  const id: unknown = (req.params as Record<string, unknown>).id;
  if (typeof body?.intent_id !== 'string' || typeof id !== 'string') {
    throw new ForbiddenException();
  }
  return { actor: correctionActor(req), id, intentId: body.intent_id };
}

/** A repeated correction or request: the caller's own row, authority now. */
export const CorrectorReplay = (
  table: 'attendance_entry_corrections' | 'attendance_correction_requests',
) =>
  ReplayedThrough(async (prisma, _tenant, cached, context) => {
    const { actor, id, intentId } = replayOf(context);
    const where = {
      tenant_id: actor.tenantId,
      attendance_record_id: id,
      intent_id: intentId,
    };
    const row =
      table === 'attendance_entry_corrections'
        ? await prisma.attendance_entry_corrections.findFirst({
            where: { ...where, corrected_by: actor.actorId },
            select: { organization_id: true },
          })
        : await prisma.attendance_correction_requests.findFirst({
            where: { ...where, requested_by: actor.actorId },
            select: { organization_id: true },
          });
    if (!row) throw new ForbiddenException();
    await prisma.$transaction((tx) =>
      assertCorrectorNow(tx, actor, row.organization_id, id),
    );
    return cached;
  });

/** A repeated decision: the caller decided it, and may still decide. */
export const DeciderReplay = () =>
  ReplayedThrough(async (prisma, _tenant, cached, context) => {
    const { actor, id, intentId } = replayOf(context);
    const row = await prisma.attendance_correction_requests.findFirst({
      where: {
        id,
        tenant_id: actor.tenantId,
        decided_by: actor.actorId,
        decision_intent_id: intentId,
      },
      select: { organization_id: true },
    });
    if (!row) throw new ForbiddenException();
    await prisma.$transaction(async (tx) => {
      await lockSchoolGrants(tx, actor.tenantId, row.organization_id);
      await assertGrantNow(
        tx,
        actor,
        row.organization_id,
        DECIDE_CAPABILITY,
        true,
      );
    });
    return cached;
  });
