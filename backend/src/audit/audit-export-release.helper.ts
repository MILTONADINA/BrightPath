import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AUDIT_EXPORT_LIMITS,
  sha256Hex,
  type AuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import type { AuditCheckpointSigner } from './audit-checkpoint.port';
import { toCheckpointRef } from './audit-chain.helper';
import {
  auditDisclosureDenied,
  writeAuditDisclosureReceipt,
} from './audit-disclosure.helper';
import { revalidateExportPurpose } from './audit-export-purpose.helper';
import {
  auditExportNdjson,
  verifyAuditCohort,
} from './audit-export-stream.helper';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  cohortScopeFor,
  loadScopedSnapshot,
  snapshotView,
  type AuditExportActor,
} from './audit-export.helper';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';

const logger = new Logger('AuditExportRelease');

/** Rejects an empty window or a missing irreversible-disclosure acknowledgement. */
export function assertAuditExportRequest(
  dto: SecurityAuditCreateExportDto,
  windowStart: Date,
  windowEnd: Date,
) {
  if (
    !(windowEnd > windowStart) ||
    dto.irreversible_disclosure_acknowledged !== true
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Invalid export request',
    );
  }
}

/** The idempotent replay of a prior snapshot for the same intent, or null. */
export async function replayPriorAuditExport(
  prisma: PrismaService,
  actor: AuditExportActor,
  dto: SecurityAuditCreateExportDto,
  requestDigest: string,
) {
  const prior = await prisma.audit_export_snapshots.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
  });
  if (prior) {
    if (
      prior.request_digest !== requestDigest ||
      prior.requested_by !== actor.userId
    ) {
      throw new DomainException(
        ErrorCode.AUDIT_INTENT_CONFLICT,
        'Intent reused for another request',
      );
    }
    return snapshotView(prior);
  }
  return null;
}

/** The EXPORT_CREATED receipt written in the snapshot's transaction. */
export async function writeExportCreatedReceipt(
  tx: Prisma.TransactionClient,
  actor: AuditExportActor,
  dto: SecurityAuditCreateExportDto,
  organizationId: string | null,
  snapshotId: string,
) {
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
}

/**
 * Concurrency limit, cohort verification and the DOWNLOAD receipt of
 * AuditExportService.openDownload; dependencies are passed in.
 */
export async function releaseAuditExportDownload(
  prisma: PrismaService,
  signer: AuditCheckpointSigner,
  alerts: AuditIntegrityAlertService,
  actor: AuditExportActor,
  snapshot: Awaited<ReturnType<typeof loadScopedSnapshot>>,
  manifest: AuditExportManifest,
  now: Date,
) {
  const windowFrom = new Date(
    now.getTime() - AUDIT_EXPORT_LIMITS.downloadCapabilityTtlMs,
  );
  // Refused early to spare the verification; decided again under the lock.
  await assertDownloadPlaceFree(prisma, actor.tenantId, windowFrom);
  const scope = await cohortScopeFor(prisma, actor.tenantId, snapshot);
  const checkpoint = await prisma.audit_chain_checkpoints.findFirst({
    where: { id: manifest.checkpoint?.id ?? '', tenant_id: actor.tenantId },
  });
  const result = await verifyAuditCohort(
    prisma,
    manifest,
    scope,
    checkpoint ? toCheckpointRef(checkpoint) : null,
    (payload, signature) => signer.verify(payload, signature),
  );
  if (result.status === 'BROKEN') {
    await alerts.recordBreak(actor.tenantId, 'EXPORT', result, manifest);
    throw new DomainException(
      ErrorCode.AUDIT_INTEGRITY_BREAK,
      'Audit integrity check failed',
      {
        sequence: result.sequence,
        class: result.break_class,
      },
    );
  }
  const capability = randomBytes(32).toString('hex');
  const receipt = {
    tenantId: actor.tenantId,
    organizationId: snapshot.organization_id,
    actorId: actor.userId,
    support: actor.support,
    route: 'GET /audit-logs/exports/:id/download',
    purpose: snapshot.purpose,
    snapshotId: snapshot.id,
    grantId: actor.grantId,
    correlationId: actor.correlationId,
  };
  const lockKey = `audit-export:${actor.tenantId}`;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    await assertDownloadPlaceFree(tx, actor.tenantId, windowFrom);
    await writeAuditDisclosureReceipt(tx, {
      ...receipt,
      kind: 'DOWNLOAD',
      capabilityHash: sha256Hex(capability),
      capabilityExpiresAt: new Date(
        now.getTime() + AUDIT_EXPORT_LIMITS.downloadCapabilityTtlMs,
      ),
    });
  });
  const mayContinue = async () => {
    try {
      if (!actor.revalidate) throw auditDisclosureDenied();
      await actor.revalidate(snapshot.organization_id);
      await revalidateExportPurpose(prisma, actor, snapshot, manifest.purpose);
      return true;
    } catch {
      logger.warn(JSON.stringify({ event: 'audit.export.stopped' }));
      await writeAuditDisclosureReceipt(prisma, {
        ...receipt,
        kind: 'DENIED',
      }).catch(() =>
        logger.error('audit.export.stopped receipt not persisted'),
      );
      return false;
    }
  };
  return {
    filename: `audit-evidence-${snapshot.id}.ndjson`,
    body: auditExportNdjson(prisma, manifest, scope, mayContinue),
  };
}

/** The tenant limit: download capabilities issued within their lifetime. */
async function assertDownloadPlaceFree(
  db: PrismaService | Prisma.TransactionClient,
  tenantId: string,
  windowFrom: Date,
) {
  const active = await db.audit_disclosure_receipts.count({
    where: {
      tenant_id: tenantId,
      kind: 'DOWNLOAD',
      granted_at: { gte: windowFrom },
    },
  });
  if (active >= AUDIT_EXPORT_LIMITS.maxConcurrentExportsPerTenant) {
    throw new DomainException(
      ErrorCode.AUDIT_EXPORT_LIMIT_REACHED,
      'Too many concurrent exports',
    );
  }
}
