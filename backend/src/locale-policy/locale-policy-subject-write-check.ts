import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import type { LocalePolicyActor } from './locale-policy-level-structure.service';
import {
  localePolicyActor,
  type LocalePolicyRequest,
} from './locale-policy-request';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

export type SubjectActor = LocalePolicyActor & {
  recheck?: (tx: Prisma.TransactionClient) => Promise<void>;
};

/**
 * Feature 24 LG-5, LC-009 (J050, PROVISIONAL): what a subject supersede reads
 * again in its own transaction: the session's second factor under the school's
 * subject lock, then the live role grant at that school.
 */
@Injectable()
export class LocalePolicySubjectWriteCheck {
  constructor(
    private readonly fence: LocalePolicyWriteFence,
    private readonly capability: LocalePolicyCapabilityService,
  ) {}

  /** The route's actor, carrying the check for the writing transaction. */
  actor(req: LocalePolicyRequest, organizationId: string): SubjectActor {
    const actor = localePolicyActor(req);
    const scope = { ...actor, organizationId };
    const session = req.user?.sessionId ?? null;
    return { ...actor, recheck: (tx) => this.hold(tx, scope, session) };
  }

  async hold(
    tx: Prisma.TransactionClient,
    scope: { tenantId: string; organizationId: string; actorId: string },
    sessionId: string | null,
  ): Promise<void> {
    await this.fence.hold(
      tx,
      `subjects:${scope.organizationId}`,
      scope.actorId,
      sessionId,
    );
    const schools = await this.capability.organizationsWith(
      scope.tenantId,
      scope.actorId,
      'academic.subject.write',
      false,
      'BP-ACADEMIC-SUBJECT-001',
      tx,
    );
    if (!schools.includes(scope.organizationId))
      throw Object.assign(
        new ForbiddenException(
          'The capability for this operation is required.',
        ),
        { provenNoEffect: true as const },
      );
  }
}
