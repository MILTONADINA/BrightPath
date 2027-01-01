import { ForbiddenException } from '@nestjs/common';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { refusedWhole } from '../purchases/purchase-access.helper';
import {
  actorOfRuleRequest,
  requireRuleAuthority,
  type RuleActor,
} from './tertiary-rule-authority.helper';

/**
 * A stored answer passes the same live read as the act: the nomination and the
 * second factor at the acting school, and the intent's own row there.
 */
function replayed(column: 'draft_intent_id' | 'publish_intent_id'): ReplayView {
  return (prisma, _tenantId, cached, context) =>
    refusedWhole(() => {
      const request = context?.switchToHttp().getRequest<{
        tertiaryRuleActor?: RuleActor;
        body?: { intent_id?: unknown };
      }>();
      const intent = request?.body?.intent_id;
      if (!request || typeof intent !== 'string')
        throw new ForbiddenException('Not recorded at this school');
      const actor = actorOfRuleRequest(request);
      return prisma.$transaction(async (tx) => {
        await requireRuleAuthority(prisma, tx, actor);
        const row = await tx.tertiary_attendance_policy_rules.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: actor.organizationId,
            [column]: intent,
          },
          select: { id: true },
        });
        if (!row) throw new ForbiddenException('Not recorded at this school');
        return cached;
      });
    });
}

export const draftReplay = replayed('draft_intent_id');
export const publishReplay = replayed('publish_intent_id');
