import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { SubjectActor } from './subject-definition-scope.helper';
import type { SubjectRow } from './subject-definition.helper';

/**
 * Archive write for one school subject (FR-013, FR-004). The status flip and its
 * `academic.subject.archived` audit fact commit in one transaction. The row is
 * never deleted, so every grade that references it keeps resolving.
 */
export async function archiveSubjectRow(
  prisma: PrismaService,
  actor: SubjectActor,
  current: SubjectRow,
  intent: { intentId: string; digest: string },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const flipped = await tx.subjects.updateMany({
      where: {
        id: current.id,
        tenant_id: actor.tenantId,
        status: { not: 'archived' },
      },
      data: {
        status: 'archived',
        is_active: false,
        archive_intent_id: intent.intentId,
        archive_request_digest: intent.digest,
      },
    });
    if (flipped.count !== 1)
      throw new ConflictException('Subject is already archived');
    await tx.audit_logs.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.actorUserId,
        action: 'academic.subject.archived',
        resource_type: 'subject',
        resource_id: current.id,
        status: 'success',
        changes: {
          organization_id: current.organization_id,
          version: current.version,
        },
      },
    });
  });
}
