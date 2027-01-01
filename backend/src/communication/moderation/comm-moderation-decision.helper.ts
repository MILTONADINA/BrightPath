import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import {
  assertCaseSchoolHeld,
  heldModerationSchools,
  type ModerationAsk,
} from './comm-moderation-authority.helper';
import { caseOrigin, loadModerationCase } from './comm-moderation-case.helper';
import {
  MODERATION_CASE_UNAVAILABLE,
  MODERATION_DECISION_UNAVAILABLE,
} from './comm-moderation-rules.helper';
import type { CaseSchoolClient } from './comm-moderation-school.helper';
import type { ModerationGrantDb } from './comm-moderation-grant-reads.helper';

export type ModerationAuthorityClient = CaseSchoolClient &
  Parameters<typeof loadModerationCase>[0] &
  ModerationGrantDb;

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
 * The caller holds the capability at the case's own school. Called on admission
 * and again inside the transaction at the moment of the effect: a grant
 * withdrawn after the request was admitted refuses the effect (FR-010 "changed
 * authority MUST refuse the effect") and the transaction writes nothing.
 */
export async function requireModerationAuthority(
  client: ModerationAuthorityClient,
  grants: CommCapabilityGrantSource,
  ask: ModerationAsk,
  reportId: string,
): Promise<string> {
  const held = await heldModerationSchools(grants, ask, client);
  const found = await loadModerationCase(
    client,
    ask.tenantId,
    reportId,
    ask.actorId,
  );
  if (!found) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
  return assertCaseSchoolHeld(client, ask.tenantId, caseOrigin(found), held);
}
