import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { notFound } from '../work-leave/work-leave-access.helper';
import {
  assertHeld,
  leaveActor,
  type SchoolLeaveCapability,
} from './school-leave-live.helper';

/**
 * A stored answer passes the live read its write passed: the session's factor
 * (the route guard runs before this), the grant at the acting school, and an
 * intent of this person there. The stored answer carries no other person.
 */
export const schoolLeaveReplay =
  (capability: SchoolLeaveCapability, act: string): ReplayView =>
  async (prisma, _tenantId, cached, context?: ExecutionContext) => {
    if (!context) throw notFound();
    const request = context.switchToHttp().getRequest<Request>();
    const actor = leaveActor(request);
    await assertHeld(prisma, actor, [capability], true);
    const { intent_id } = request.body as { intent_id: string };
    const row = await prisma.leave_intents.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.actingSchoolId,
        actor_user_id: actor.actorUserId,
        act,
        intent_id,
      },
    });
    if (!row) throw notFound();
    return cached;
  };
