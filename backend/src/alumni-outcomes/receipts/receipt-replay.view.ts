/**
 * INV-AUTHZ-613: a stored answer is given again only while the person who acted
 * still holds the capability at that school, second factor included.
 */
import { ForbiddenException } from '@nestjs/common';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../../common/capabilities/alumni-outcomes.capabilities';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import type { ReceiptAct } from './act-guard.helper';

export function receiptReplayView(act: ReceiptAct): ReplayView {
  return async (prisma, tenantId, cached) => {
    const answer = (cached ?? {}) as {
      id?: string;
      submission_id?: string;
      version_id?: string;
    };
    let resultId = answer.id ?? answer.submission_id;
    if (!resultId && answer.version_id && tenantId) {
      const publication = await prisma.alumni_evidence_publications.findFirst({
        where: { tenant_id: tenantId, id: answer.version_id },
        select: { submission_id: true },
      });
      resultId = publication?.submission_id;
    }
    const intent =
      tenantId && resultId
        ? await prisma.alumni_evidence_act_intents.findFirst({
            where: { tenant_id: tenantId, act, result_id: resultId },
          })
        : null;
    const held =
      !!intent &&
      (await holdsCapability(
        intent.tenant_id,
        intent.organization_id,
        CAP.METRIC_ACTIVATE,
        intent.actor_id,
        new Date(),
        prisma,
      ));
    if (!held) {
      throw new ForbiddenException('The capability is no longer held.');
    }
    return cached;
  };
}
