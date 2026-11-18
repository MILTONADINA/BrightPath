import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import { MODERATION_DECISION_UNAVAILABLE } from './comm-moderation-rules.helper';

/**
 * features/feature-09 FR-010, FR-009. Restriction and restoration are addressed by the
 * decision they act on (`/moderation/decisions/{id}/...`). Resolves the decision step to
 * its case, tenant-predicated; a missing or non-decision step hides existence (404).
 */
export async function resolveDecisionCase(
  prisma: Pick<PrismaService, 'comm_moderation_steps'>,
  tenantId: string,
  decisionId: string,
): Promise<string> {
  const decision = await prisma.comm_moderation_steps.findFirst({
    where: { id: decisionId, tenant_id: tenantId, kind: 'DECISION' },
    select: { report_id: true },
  });
  if (!decision) throw new NotFoundException(MODERATION_DECISION_UNAVAILABLE);
  return decision.report_id;
}

/**
 * Asks the grant source for one moderation capability. Called on admission and again
 * inside the transaction at the moment of the effect: a grant withdrawn after the
 * request was admitted refuses the effect (FR-010 "changed authority MUST refuse the
 * effect") and the transaction writes nothing.
 */
export function requireModerationAuthority(
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  capability: CommunicationCapability,
): Promise<void> {
  return requireCommCapability(grants, {
    tenantId,
    organizationId: null,
    actorId,
    capability,
  });
}
