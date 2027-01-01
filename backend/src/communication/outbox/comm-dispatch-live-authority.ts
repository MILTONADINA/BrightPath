import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import { refuseDispatch } from './comm-dispatch-context.helper';

export interface DispatchAuthorityQuestion {
  tenantId: string;
  organizationId: string;
  actorId: string;
  sessionId: string | null;
}

/**
 * features/feature-09 FR-023: the writing transaction reads the grant and this
 * session's second factor again after its locks (INV-AUTHZ-610). The request's
 * snapshot is not proof: a factor or a grant that ran out during the wait refuses.
 * Asked before the first write only, so a refusal releases the request's key.
 */
@Injectable()
export class CommDispatchLiveAuthority {
  async require(
    tx: Prisma.TransactionClient,
    question: DispatchAuthorityQuestion,
  ): Promise<void> {
    const { tenantId, organizationId, actorId, sessionId } = question;
    const proof = await loadSessionAssurance(tx, actorId, sessionId);
    const held = await holdsCapability(
      tenantId,
      organizationId,
      'communication.dispatch',
      actorId,
      new Date(),
      tx,
      proof.elevation !== null,
    ).catch(releaseOnStepUp);
    if (!held) refuseDispatch();
  }
}
