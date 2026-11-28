import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FILE_STATE } from './files-use-states';
import { writeFilesUseAudit } from './files-use-scope.helper';
import {
  CleanupCandidate,
  CleanupClaim,
  CLEANUP_RETRY_DELAY_MS,
  closeClaim,
} from './files-cleanup.helper';
import { FileCleanupOutcome } from './dto/files-use-cleanup.dto';

/**
 * Bytes are verified gone. Move the row to PURGED (CAS on observed state and
 * checksum) and close the claim (CAS on its token) in ONE transaction with
 * the audit row. If either CAS misses, nothing commits and the outcome is
 * INDETERMINATE: the next run re-reconciles and finds the bytes absent.
 */
export async function finalizeCleanupPurge(
  prisma: PrismaService,
  logger: Logger,
  candidate: CleanupCandidate,
  claim: CleanupClaim,
  outcome: FileCleanupOutcome,
): Promise<FileCleanupOutcome> {
  try {
    await prisma.$transaction(async (tx) => {
      const moved = await tx.file_objects.updateMany({
        where: {
          id: candidate.id,
          tenant_id: candidate.tenant_id,
          organization_id: candidate.organization_id,
          state: candidate.state,
          checksum: candidate.checksum,
        },
        data: { state: FILE_STATE.PURGED, updated_at: new Date() },
      });
      if (moved.count !== 1)
        throw new Error('object state changed after removal');
      if (!(await closeClaim(tx, claim, outcome, null))) {
        throw new Error('claim no longer held');
      }
      await writeFilesUseAudit(tx, {
        tenantId: candidate.tenant_id,
        organizationId: candidate.organization_id,
        userId: null,
        action: 'file.cleanup.purge',
        resourceType: 'file_object',
        resourceId: candidate.id,
        changes: {
          from_state: candidate.state,
          outcome,
          attempt_id: claim.attemptId,
        },
      });
    });
    return outcome;
  } catch (e) {
    logger.error(`Purge of object ${candidate.id} not recorded: ${String(e)}`);
    await closeClaim(prisma, claim, 'INDETERMINATE', CLEANUP_RETRY_DELAY_MS);
    return 'INDETERMINATE';
  }
}
