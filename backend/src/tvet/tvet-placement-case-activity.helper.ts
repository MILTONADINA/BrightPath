import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { PLACEMENT_ATTESTATION_STOPPED } from './tvet-logbook-hold.helper';
import { refuseCase } from './tvet-placement-case-scope.helper';

/**
 * feature-92 FR-017: an unsafe placement stops dependent activity under the
 * current authority, not only attestations. This guard is for the learner's
 * new log-entry write path (wired by the integrator, see wiring.md): a
 * suspended or terminated placement refuses a new entry with the same typed
 * code as a stopped attestation, naming the human recovery route. Entries the
 * server already holds are untouched; nothing reads the clock.
 */
export async function assertPlacementActivityOpen(
  prisma: PrismaService,
  args: { tenantId: string; placementId: string; operation: string },
): Promise<void> {
  const placement = await prisma.industry_attachments.findFirst({
    where: { id: args.placementId, tenant_id: args.tenantId },
    select: { status: true },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  if (PLACEMENT_ATTESTATION_STOPPED.includes(placement.status)) {
    throw refuseCase(
      args.operation,
      ErrorCode.PLACEMENT_SITE_SUSPENDED,
      'The placement is suspended or terminated; new activity is stopped',
      {
        recovery:
          'emergency_transfer_review_or_explicit_incomplete_by_human_authority',
      },
    );
  }
}
