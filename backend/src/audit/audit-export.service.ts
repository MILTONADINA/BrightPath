import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AUDIT_EXPORT_LIMITS,
  AUDIT_REDACTION_POLICY_VERSION,
  auditChainScope,
  sha256Hex,
  type AuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  type AuditCheckpointMirror,
  type AuditCheckpointSigner,
} from './audit-checkpoint.port';
import { sealPendingAuditFacts, toCheckpointRef, writeAuditCheckpoint } from './audit-chain.helper';
import { captureAuditCohort } from './security-audit.helper';
import { writeAuditDisclosureReceipt } from './audit-disclosure.helper';
import { auditExportNdjson, verifyAuditCohort } from './audit-export-stream.helper';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  auditCheckpointOrUnavailable,
  cohortScopeFor,
  exportRequestDigestFor,
  loadScopedSnapshot,
  snapshotView,
  type AuditExportActor,
} from './audit-export.helper';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';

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
    @Inject(AUDIT_CHECKPOINT_SIGNER) private readonly signer: AuditCheckpointSigner,
    @Inject(AUDIT_CHECKPOINT_MIRROR) private readonly mirror: AuditCheckpointMirror,
    private readonly alerts: AuditIntegrityAlertService,
  ) {}

  async createSnapshot(actor: AuditExportActor, dto: SecurityAuditCreateExportDto) {
    const windowStart = new Date(dto.window_start);
    const windowEnd = new Date(dto.window_end);
    if (!(windowEnd > windowStart) || dto.irreversible_disclosure_acknowledged !== true) {
      throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'Invalid export request');
    }
    const organizationId = dto.organization_id ?? null;
    const requestDigest = exportRequestDigestFor(actor, dto, windowStart, windowEnd);
    const prior = await this.prisma.audit_export_snapshots.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.request_digest !== requestDigest || prior.requested_by !== actor.userId) {
        throw new DomainException(ErrorCode.AUDIT_INTENT_CONFLICT, 'Intent reused for another request');
      }
      return snapshotView(prior);
    }
    // Seal, then checkpoint, then capture: nothing sealed escapes the cohort.
    await sealPendingAuditFacts(this.prisma, actor.tenantId);
    const checkpoint = await auditCheckpointOrUnavailable(() =>
      writeAuditCheckpoint(this.prisma, this.signer, this.mirror, actor.tenantId),
    );
    const snapshotId = randomUUID();
    const cohort = await captureAuditCohort(
      this.prisma,
      { snapshotId, tenantId: actor.tenantId, organizationId, purpose: dto.purpose, windowStart, windowEnd },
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
          first_sequence: cohort.firstSequence === null ? null : BigInt(cohort.firstSequence),
          upper_sequence: BigInt(cohort.upperSequence),
          declared_total: BigInt(cohort.declaredTotal),
          completeness: cohort.manifest.completeness,
          policy_version: AUDIT_REDACTION_POLICY_VERSION,
          manifest: cohort.manifest as unknown as Prisma.InputJsonValue,
          manifest_digest: cohort.manifest.digest,
          intent_id: dto.intent_id,
          request_digest: requestDigest,
          expires_at: new Date(now.getTime() + AUDIT_EXPORT_LIMITS.snapshotTtlMs),
          created_at: now,
        },
      });
      await writeAuditDisclosureReceipt(tx, {
        tenantId: actor.tenantId,
        organizationId,
        actorId: actor.userId,
        support: actor.support,
        kind: 'EXPORT_CREATED',
        route: 'POST /audit-logs/exports',
        purpose: dto.purpose,
        snapshotId,
        grantId: actor.grantId,
        correlationId: actor.correlationId,
      });
      return row;
    });
    return snapshotView(created);
  }

  async getSnapshot(actor: AuditExportActor, snapshotId: string) {
    return snapshotView(await loadScopedSnapshot(this.prisma, actor, snapshotId));
  }

  /**
   * Revalidates, verifies, records the DOWNLOAD receipt (the one-purpose,
   * 15-minute byte capability) and only then returns the stream.
   */
  async openDownload(actor: AuditExportActor, snapshotId: string) {
    const snapshot = await loadScopedSnapshot(this.prisma, actor, snapshotId);
    const now = new Date();
    if (snapshot.expires_at.getTime() <= now.getTime()) {
      throw new DomainException(ErrorCode.AUDIT_SNAPSHOT_EXPIRED, 'This export has expired');
    }
    const manifest = snapshot.manifest as unknown as AuditExportManifest;
    if (snapshot.requested_by !== actor.userId || manifest.digest !== snapshot.manifest_digest) {
      throw new DomainException(ErrorCode.AUDIT_EXPORT_NOT_FOUND, 'Export not found');
    }
    const windowFrom = new Date(now.getTime() - AUDIT_EXPORT_LIMITS.downloadCapabilityTtlMs);
    const active = await this.prisma.audit_disclosure_receipts.count({
      where: { tenant_id: actor.tenantId, kind: 'DOWNLOAD', granted_at: { gte: windowFrom } },
    });
    if (active >= AUDIT_EXPORT_LIMITS.maxConcurrentExportsPerTenant) {
      throw new DomainException(ErrorCode.AUDIT_EXPORT_LIMIT_REACHED, 'Too many concurrent exports');
    }
    const scope = await cohortScopeFor(this.prisma, actor.tenantId, snapshot);
    const checkpoint = await this.prisma.audit_chain_checkpoints.findFirst({
      where: { id: manifest.checkpoint?.id ?? '', tenant_id: actor.tenantId },
    });
    const result = await verifyAuditCohort(
      this.prisma,
      manifest,
      scope,
      checkpoint ? toCheckpointRef(checkpoint) : null,
      (payload, signature) => this.signer.verify(payload, signature),
    );
    if (result.status === 'BROKEN') {
      await this.alerts.recordBreak(actor.tenantId, 'EXPORT', result, manifest);
      throw new DomainException(ErrorCode.AUDIT_INTEGRITY_BREAK, 'Audit integrity check failed', {
        sequence: result.sequence,
        class: result.break_class,
      });
    }
    const capability = randomBytes(32).toString('hex');
    await writeAuditDisclosureReceipt(this.prisma, {
      tenantId: actor.tenantId,
      organizationId: snapshot.organization_id,
      actorId: actor.userId,
      support: actor.support,
      kind: 'DOWNLOAD',
      route: 'GET /audit-logs/exports/:id/download',
      purpose: snapshot.purpose,
      snapshotId: snapshot.id,
      grantId: actor.grantId,
      capabilityHash: sha256Hex(capability),
      capabilityExpiresAt: new Date(now.getTime() + AUDIT_EXPORT_LIMITS.downloadCapabilityTtlMs),
      correlationId: actor.correlationId,
    });
    return {
      filename: `audit-evidence-${snapshot.id}.ndjson`,
      body: auditExportNdjson(this.prisma, manifest, scope),
    };
  }
}
