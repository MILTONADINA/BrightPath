import { NotFoundException } from '@nestjs/common';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { requireTenantId } from '../../common/require-tenant-id';
import { StoredCommCapabilityGrants } from '../outbox/comm-stored-grants';
import { requireModerationAuthority } from './comm-moderation-decision.helper';
import { MODERATION_CASE_UNAVAILABLE } from './comm-moderation-rules.helper';

/**
 * features/feature-09 FR-024.b: a stored answer of a moderator's act passes the
 * same live read as the act. The step names who wrote it, for which case and
 * under which capability; the second factor is this request's own.
 */
export const moderationReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
) => {
  const tenant = requireTenantId(tenantId);
  const body = cached as { data?: unknown };
  const answer = (body.data ?? body) as { id?: string; step?: { id?: string } };
  const stepId = answer.step?.id ?? answer.id;
  const step = stepId
    ? await prisma.comm_moderation_steps.findFirst({
        where: { id: stepId, tenant_id: tenant },
        select: { actor_id: true, report_id: true, capability: true },
      })
    : null;
  if (!step?.capability)
    throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
  await requireModerationAuthority(
    prisma,
    new StoredCommCapabilityGrants(prisma),
    {
      tenantId: tenant,
      actorId: step.actor_id,
      capability: step.capability as CommunicationCapability,
    },
    step.report_id,
  );
  return cached;
};
