import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';
import {
  FILES_USE_OPERATION_PROFILE,
  FilesUseOperationProfile,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { FILE_QUARANTINE_BUCKET } from '../lifecycle/file-lifecycle-policy';
import {
  removeExactStoredObject,
  StorageRemoveListClient,
} from '../files-storage-gc.helper';
import { assertFilesUseOperationEnabled } from './files-use-profile.guard';
import { FILE_STATE } from './files-use-states';
import { lockFileObjectState, writeFilesUseAudit } from './files-use-scope.helper';
import {
  claimCandidate,
  CleanupCandidate,
  CleanupClaim,
  CLEANUP_BLOCKED_DELAY_MS,
  CLEANUP_RETRY_DELAY_MS,
  closeClaim,
  hasActiveReference,
  hasBlockingHold,
  preflightCleanupCandidate,
  recoverStaleClaims,
  selectCleanupCandidate,
} from './files-cleanup.helper';
import { expireAbandonedReservations } from './files-reservation-expiry.helper';
import {
  DurableProcessCleanupResultDto,
  FileCleanupOutcome,
} from './dto/files-use-cleanup.dto';

/**
 * FR-008 / BP-FILE-CLEANUP-001: reconcile and purge ONE abandoned, rejected or
 * expired object per run, under retention and legal hold.
 *
 * Safety properties, each tied to a scenario of BP-FILE-CLEANUP-AC-001:
 * - duplicate worker: the claim is an insert CAS; the loser touches nothing;
 * - active reference / hold: checked under the object row lock; purge denied;
 * - provider failure / lost response: the object row is never changed and the
 *   run reports PROVIDER_FAILED or INDETERMINATE, never a purge;
 * - restore: an object previously certified purged that reappears is parked
 *   for review, never re-purged blindly;
 * - another object: exactly one validated key reaches the provider, and a key
 *   shared with another live row is never removed.
 */
@Injectable()
export class FilesCleanupService {
  private readonly logger = new Logger(FilesCleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
    @Inject(FILES_USE_OPERATION_PROFILE)
    private readonly profile: FilesUseOperationProfile,
  ) {}

  async runOnce(): Promise<DurableProcessCleanupResultDto> {
    // OWNER-FILE-001: denied before any recovery, selection or claim.
    assertFilesUseOperationEnabled(this.profile, 'cleanup');

    const recovered = await recoverStaleClaims(this.prisma);
    // INV-STORAGE-010: retire reservations whose last capability is dead.
    await expireAbandonedReservations(this.prisma);
    const candidate = await selectCleanupCandidate(this.prisma);
    if (!candidate) return this.result('NOTHING_DUE', null, recovered, 0);

    const claim = await claimCandidate(this.prisma, candidate);
    if (!claim) return this.result('CLAIM_LOST', candidate.id, recovered, 0);

    let outcome: FileCleanupOutcome;
    try {
      outcome = await this.reconcile(candidate, claim);
    } catch (e) {
      this.logger.error(`Cleanup of object ${candidate.id} aborted: ${String(e)}`);
      await closeClaim(this.prisma, claim, 'INDETERMINATE', CLEANUP_RETRY_DELAY_MS);
      outcome = 'INDETERMINATE';
    }
    return this.result(outcome, candidate.id, recovered, 1);
  }

  private async reconcile(
    candidate: CleanupCandidate,
    claim: CleanupClaim,
  ): Promise<FileCleanupOutcome> {
    const parked = await preflightCleanupCandidate(this.prisma, candidate, this.logger);
    if (parked) return this.close(claim, parked, null);

    const blocked = await this.prisma.$transaction(async (tx) => {
      const locked = await lockFileObjectState(tx, candidate);
      if (
        !locked ||
        locked.state !== candidate.state ||
        locked.checksum !== candidate.checksum ||
        locked.server_path !== candidate.server_path
      ) {
        return 'STATE_CHANGED' as const;
      }
      if (locked.legal_hold || (await hasBlockingHold(tx, candidate))) return 'BLOCKED_HOLD' as const;
      if (await hasActiveReference(tx, candidate)) return 'BLOCKED_REFERENCE' as const;
      return null;
    });
    if (blocked === 'STATE_CHANGED') return this.close(claim, blocked, 0);
    if (blocked) return this.close(claim, blocked, CLEANUP_BLOCKED_DELAY_MS);

    const removal = await removeExactStoredObject(
      this.supabase.getClient() as unknown as StorageRemoveListClient,
      FILE_QUARANTINE_BUCKET,
      candidate.server_path,
    );
    if (removal === 'failed') return this.close(claim, 'PROVIDER_FAILED', CLEANUP_RETRY_DELAY_MS);
    if (removal === 'indeterminate') return this.close(claim, 'INDETERMINATE', CLEANUP_RETRY_DELAY_MS);

    const outcome: FileCleanupOutcome = removal === 'removed' ? 'PURGED' : 'PURGED_ALREADY_ABSENT';
    return this.finalizePurge(candidate, claim, outcome);
  }

  /**
   * Bytes are verified gone. Move the row to PURGED (CAS on observed state and
   * checksum) and close the claim (CAS on its token) in ONE transaction with
   * the audit row. If either CAS misses, nothing commits and the outcome is
   * INDETERMINATE: the next run re-reconciles and finds the bytes absent.
   */
  private async finalizePurge(
    candidate: CleanupCandidate,
    claim: CleanupClaim,
    outcome: FileCleanupOutcome,
  ): Promise<FileCleanupOutcome> {
    try {
      await this.prisma.$transaction(async (tx) => {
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
        if (moved.count !== 1) throw new Error('object state changed after removal');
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
          changes: { from_state: candidate.state, outcome, attempt_id: claim.attemptId },
        });
      });
      return outcome;
    } catch (e) {
      this.logger.error(`Purge of object ${candidate.id} not recorded: ${String(e)}`);
      await closeClaim(this.prisma, claim, 'INDETERMINATE', CLEANUP_RETRY_DELAY_MS);
      return 'INDETERMINATE';
    }
  }

  private async close(
    claim: CleanupClaim,
    outcome: FileCleanupOutcome,
    delayMs: number | null,
  ): Promise<FileCleanupOutcome> {
    const closed = await closeClaim(this.prisma, claim, outcome, delayMs);
    return closed ? outcome : 'INDETERMINATE';
  }

  private result(
    outcome: FileCleanupOutcome,
    objectId: string | null,
    recovered: number,
    reconciled: number,
  ): DurableProcessCleanupResultDto {
    return { reconciled, outcome, object_id: objectId, recovered_stale_claims: recovered };
  }
}
