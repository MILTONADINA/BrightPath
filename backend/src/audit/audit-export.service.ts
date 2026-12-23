import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AUDIT_EXPORT_LIMITS,
  AUDIT_REDACTION_POLICY_VERSION,
  auditChainScope,
  type AuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  type AuditCheckpointMirror,
  type AuditCheckpointSigner,
} from './audit-checkpoint.port';
import {
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import { captureAuditCohort } from './security-audit.helper';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { revalidateExportRetrieval } from './audit-export-purpose.helper';
import {
  auditCheckpointOrUnavailable,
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
  writeExportCreatedReceipt,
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
    assertAuditExportRequest(dto, windowStart, windowEnd);
    const organizationId = dto.organization_id ?? null;
    const requestDigest = exportRequestDigestFor(
      actor,
      dto,
      windowStart,
      windowEnd,
    );
    const replayed = await replayPriorAuditExport(
      this.prisma,
      actor,
      dto,
      requestDigest,
    );
    if (replayed) return replayed;
    // Seal, then checkpoint, then capture: nothing sealed escapes the cohort.
    await sealPendingAuditFacts(this.prisma, actor.tenantId);
    const checkpoint = await auditCheckpointOrUnavailable(() =>
      writeAuditCheckpoint(
        this.prisma,
        this.signer,
        this.mirror,
        actor.tenantId,
      ),
    );
    const snapshotId = randomUUID();
    const cohort = await captureAuditCohort(
      this.prisma,
      {
        snapshotId,
        tenantId: actor.tenantId,
        organizationId,
        purpose: dto.purpose,
        windowStart,
        windowEnd,
      },
      checkpoint,
      (digest) => this.signer.sign(digest),
    );
    const now = new Date();
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.audit_export_snapshots.create({
        data: {
          id: snapshotId,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          scope_kind: organizationId ? 'SCHOOL' : 'TENANT',
          requested_by: actor.userId,
          purpose: dto.purpose,
          purpose_reference: dto.purpose_reference,
          recipient: dto.recipient,
          destination: dto.destination,
          irreversible_ack_at: now,
          window_start: windowStart,
          window_end: windowEnd,
          chain_scope: auditChainScope(actor.tenantId),
          first_sequence:
            cohort.firstSequence === null ? null : BigInt(cohort.firstSequence),
          upper_sequence: BigInt(cohort.upperSequence),
          declared_total: BigInt(cohort.declaredTotal),
          completeness: cohort.manifest.completeness,
          policy_version: AUDIT_REDACTION_POLICY_VERSION,
          manifest: cohort.manifest as unknown as Prisma.InputJsonValue,
          manifest_digest: cohort.manifest.digest,
          intent_id: dto.intent_id,
          request_digest: requestDigest,
          expires_at: new Date(
            now.getTime() + AUDIT_EXPORT_LIMITS.snapshotTtlMs,
          ),
          created_at: now,
        },
      });
      await writeExportCreatedReceipt(
        tx,
        actor,
        dto,
        organizationId,
        snapshotId,
      );
      return row;
    });
    return snapshotView(created);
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
