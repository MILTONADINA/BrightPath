import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';
import {
  FILES_USE_OPERATION_PROFILE,
  FilesUseOperationProfile,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { FILE_QUARANTINE_BUCKET } from '../lifecycle/file-lifecycle-policy';
import { removeExactStoredObject } from '../files-storage-gc.helper';
import { assertFilesUseOperationEnabled } from './files-use-profile.guard';
import { lockFileObjectState } from './files-use-scope.helper';
import {
  claimCandidate,
  claimStillCoversDelete,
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
import { finalizeCleanupPurge } from './files-cleanup-purge.helper';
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
      this.logger.error(
        `Cleanup of object ${candidate.id} aborted: ${String(e)}`,
      );
      await closeClaim(
        this.prisma,
        claim,
        'INDETERMINATE',
        CLEANUP_RETRY_DELAY_MS,
      );
      outcome = 'INDETERMINATE';
    }
    return this.result(outcome, candidate.id, recovered, 1);
  }

  private async reconcile(
    candidate: CleanupCandidate,
    claim: CleanupClaim,
  ): Promise<FileCleanupOutcome> {
    const parked = await preflightCleanupCandidate(
      this.prisma,
      candidate,
      this.logger,
    );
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
      if (locked.legal_hold || (await hasBlockingHold(tx, candidate)))
        return 'BLOCKED_HOLD' as const;
      if (await hasActiveReference(tx, candidate))
        return 'BLOCKED_REFERENCE' as const;
      return null;
    });
    if (blocked === 'STATE_CHANGED') return this.close(claim, blocked, 0);
    if (blocked) return this.close(claim, blocked, CLEANUP_BLOCKED_DELAY_MS);
    // A hold published once this claim lapses would not see it (GR-07). No
    // delete was asked for, so the effect is known: nothing changed.
    if (!claimStillCoversDelete(claim))
      return this.close(claim, 'STATE_CHANGED', CLEANUP_RETRY_DELAY_MS);

    const removal = await removeExactStoredObject(
      this.supabase.getClient(),
      FILE_QUARANTINE_BUCKET,
      candidate.server_path,
    );
    if (removal === 'failed')
      return this.close(claim, 'PROVIDER_FAILED', CLEANUP_RETRY_DELAY_MS);
    if (removal === 'indeterminate')
      return this.close(claim, 'INDETERMINATE', CLEANUP_RETRY_DELAY_MS);

    const outcome: FileCleanupOutcome =
      removal === 'removed' ? 'PURGED' : 'PURGED_ALREADY_ABSENT';
    return finalizeCleanupPurge(
      this.prisma,
      this.logger,
      candidate,
      claim,
      outcome,
    );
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
    return {
      reconciled,
      outcome,
      object_id: objectId,
      recovered_stale_claims: recovered,
    };
  }
}
