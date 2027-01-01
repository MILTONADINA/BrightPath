import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuditExportManifest } from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  type AuditCheckpointMirror,
  type AuditCheckpointSigner,
} from './audit-checkpoint.port';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { revalidateExportRetrieval } from './audit-export-purpose.helper';
import {
  assertCheckpointSigner,
  createAuditSnapshot,
} from './audit-export-create.helper';
import {
  exportRequestDigestFor,
  loadScopedSnapshot,
  snapshotView,
  type AuditExportActor,
} from './audit-export.helper';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';
import {
  assertAuditExportRequest,
  releaseAuditExportDownload,
  replayPriorAuditExport,
} from './audit-export-release.helper';

/**
 * BP-AUDIT-EXPORT-001 export lifecycle (FR-001, FR-002, FR-005): a stable,
 * idempotent snapshot with limits, expiry, recipient and destination
 * confirmation and the irreversible-disclosure acknowledgement; retrieval
 * revalidates requester, purpose, scope and artifact identity, verifies the
 * cohort, and commits the disclosure receipt before any byte is released.
 * Authorization (capability, support grant) happens in the controller.
 */
@Injectable()
export class AuditExportService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUDIT_CHECKPOINT_SIGNER)
    private readonly signer: AuditCheckpointSigner,
    @Inject(AUDIT_CHECKPOINT_MIRROR)
    private readonly mirror: AuditCheckpointMirror,
    private readonly alerts: AuditIntegrityAlertService,
  ) {}

  async createSnapshot(
    actor: AuditExportActor,
    dto: SecurityAuditCreateExportDto,
  ) {
    const windowStart = new Date(dto.window_start);
    const windowEnd = new Date(dto.window_end);
    await beforeWrite(() =>
      Promise.resolve().then(() =>
        assertAuditExportRequest(dto, windowStart, windowEnd),
      ),
    );
    const organizationId = dto.organization_id ?? null;
    const requestDigest = exportRequestDigestFor(
      actor,
      dto,
      windowStart,
      windowEnd,
    );
    const replayed = await beforeWrite(() =>
      replayPriorAuditExport(this.prisma, actor, dto, requestDigest),
    );
    if (replayed) return replayed;
    // Custody that cannot sign is refused before anything is written.
    await beforeWrite(() => assertCheckpointSigner(this.signer));
    return createAuditSnapshot(
      { prisma: this.prisma, signer: this.signer, mirror: this.mirror },
      { actor, dto, organizationId, windowStart, windowEnd, requestDigest },
    );
  }

  async getSnapshot(actor: AuditExportActor, snapshotId: string) {
    return snapshotView(
      await loadScopedSnapshot(this.prisma, actor, snapshotId),
    );
  }

  /**
   * Revalidates, verifies, records the DOWNLOAD receipt (the one-purpose,
   * 15-minute byte capability) and only then returns the stream.
   */
  async openDownload(actor: AuditExportActor, snapshotId: string) {
    const snapshot = await loadScopedSnapshot(this.prisma, actor, snapshotId);
    const now = new Date();
    if (snapshot.expires_at.getTime() <= now.getTime()) {
      throw new DomainException(
        ErrorCode.AUDIT_SNAPSHOT_EXPIRED,
        'This export has expired',
      );
    }
    const manifest = snapshot.manifest as unknown as AuditExportManifest;
    if (
      snapshot.requested_by !== actor.userId ||
      manifest.digest !== snapshot.manifest_digest
    ) {
      throw new DomainException(
        ErrorCode.AUDIT_EXPORT_NOT_FOUND,
        'Export not found',
      );
    }
    await revalidateExportRetrieval(
      this.prisma,
      this.signer,
      this.alerts,
      actor,
      snapshot,
      manifest,
    );
    return releaseAuditExportDownload(
      this.prisma,
      this.signer,
      this.alerts,
      actor,
      snapshot,
      manifest,
      now,
    );
  }
}
