import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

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
