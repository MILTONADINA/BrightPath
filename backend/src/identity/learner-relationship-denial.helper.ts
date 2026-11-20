import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-001 (BP-GLOBAL-AC-003): a cross-scope or direct-object-reference attempt
 * on a learner relationship is denied with the uniform not-found AND leaves a
 * redacted denial fact (`identity.access.denied`). The fact stores only the
 * caller's own session tenant and a reason class: no actor, school, learner,
 * relationship or requested id. It is written outside the failed transaction,
 * and a failed write never turns the denial into a success.
 */
const logger = new Logger('LearnerRelationshipDenial');

export async function recordRelationshipDenial(
  prisma: Pick<PrismaService, 'audit_logs'>,
  tenantId: string,
): Promise<void> {
  try {
    await prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: null,
        resource_id: null,
        school_id: null,
        action: 'identity.access.denied',
        resource_type: 'learner_relationship',
        status: 'denied',
        changes: { reason_class: 'out_of_scope' },
      },
    });
  } catch (error) {
    logger.warn(
      `identity.access.denied write failed: ${
        error instanceof Error ? error.name : 'unknown'
      }`,
    );
  }
}

/** Run one relationship operation; log a redacted fact when it is denied. */
export async function withDenialFact<T>(
  prisma: Pick<PrismaService, 'audit_logs'>,
  tenantId: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.RELATIONSHIP_NOT_FOUND
    ) {
      await recordRelationshipDenial(prisma, tenantId);
    }
    throw error;
  }
}
