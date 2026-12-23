import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  auditManifestIntact,
  isUsableExceptionalGrant,
  type AuditDisclosurePrincipal,
  type AuditExportManifest,
  type AuditVerification,
} from '../common/graph-security-audit-policy-helper';
import type { AuditCheckpointSigner } from './audit-checkpoint.port';
import type { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  auditDisclosureDenied,
  writeAuditDisclosureReceipt,
} from './audit-disclosure.helper';
import type { AuditExportActor } from './audit-export.helper';
import { SECURITY_AUDIT_EXPORT_PURPOSES } from './dto/security-audit.dto';

/**
 * BP-EXPORT-DOWNLOAD-001 / FR-005: retrieval revalidates the stated purpose
 * against the current authority at download time, not only at snapshot
 * creation. A tenant download needs the snapshot purpose to be a catalogued
 * export purpose that the manifest still declares. A support download also
 * needs the active exceptional grant to carry that same purpose. Any failure
 * writes a DENIED receipt (reason code in the log, no payload) and answers the
 * identity-opaque AUDIT.EXPORT.NOT_AUTHORIZED.
 */
const logger = new Logger('AuditExportPurpose');
const DOWNLOAD_ROUTE = 'GET /audit-logs/exports/:id/download';

export type ExportPurposeDenial =
  | 'PURPOSE_NOT_CATALOGUED'
  | 'PURPOSE_CHANGED'
  | 'AUTHORITY_GRANT_MISSING'
  | 'AUTHORITY_PURPOSE_MISMATCH'
  | 'AUTHORITY_GRANT_UNUSABLE';

async function denialReason(
  prisma: PrismaService,
  actor: AuditExportActor,
  purpose: string,
  manifestPurpose: unknown,
): Promise<ExportPurposeDenial | null> {
  const catalogued = (
    SECURITY_AUDIT_EXPORT_PURPOSES as readonly string[]
  ).includes(purpose);
  if (!catalogued) return 'PURPOSE_NOT_CATALOGUED';
  if (manifestPurpose !== purpose) return 'PURPOSE_CHANGED';
  if (!actor.support) return null;
  if (!actor.grantId) return 'AUTHORITY_GRANT_MISSING';
  const grant = await prisma.audit_exceptional_grants.findFirst({
    where: { id: actor.grantId, tenant_id: actor.tenantId },
  });
  if (!grant) return 'AUTHORITY_GRANT_MISSING';
  if (grant.purpose !== purpose) return 'AUTHORITY_PURPOSE_MISMATCH';
  const principal: AuditDisclosurePrincipal = {
    userId: actor.userId,
    tenantId: actor.tenantId,
    roles: [],
    impersonating: true,
  };
  return isUsableExceptionalGrant(grant, principal, actor.tenantId, new Date())
    ? null
    : 'AUTHORITY_GRANT_UNUSABLE';
}

interface SnapshotIdentity {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  window_start: Date;
  window_end: Date;
  first_sequence: bigint | null;
  upper_sequence: bigint;
}

/** The request may spell a uuid in upper case; the column reads back in lower. */
const sameId = (signed: string | null, stored: string | null) =>
  signed?.toLowerCase() === stored?.toLowerCase();

/**
 * The stream takes its school and window from the row, so the row must still
 * say what the signed manifest says.
 */
function manifestNamesSnapshot(
  manifest: AuditExportManifest,
  snapshot: SnapshotIdentity,
): boolean {
  return (
    manifest.snapshot_id === snapshot.id &&
    sameId(manifest.tenant_id, snapshot.tenant_id) &&
    sameId(manifest.organization_id, snapshot.organization_id) &&
    manifest.window_start === snapshot.window_start.toISOString() &&
    manifest.window_end === snapshot.window_end.toISOString()
  );
}

/**
 * FR-005 retrieval revalidation before any byte or DOWNLOAD receipt: the
 * stated purpose first, then the artifact identity. A manifest that no longer
 * matches its digest, signature or snapshot row is a typed integrity failure,
 * recorded and alerted; the range comes from the row, not the manifest.
 */
export async function revalidateExportRetrieval(
  prisma: PrismaService,
  signer: AuditCheckpointSigner,
  alerts: AuditIntegrityAlertService,
  actor: AuditExportActor,
  snapshot: SnapshotIdentity & { purpose: string },
  manifest: AuditExportManifest,
): Promise<void> {
  await revalidateExportPurpose(prisma, actor, snapshot, manifest.purpose);
  const intact = auditManifestIntact(manifest, (payload, signature) =>
    signer.verify(payload, signature),
  );
  if (intact && manifestNamesSnapshot(manifest, snapshot)) return;
  const broken: AuditVerification = {
    status: 'BROKEN',
    break_class: 'MANIFEST_MISMATCH',
    sequence: null,
    index: null,
  };
  await alerts.recordBreak(actor.tenantId, 'EXPORT', broken, {
    first_sequence:
      snapshot.first_sequence === null ? null : Number(snapshot.first_sequence),
    last_sequence: Number(snapshot.upper_sequence),
  });
  throw new DomainException(
    ErrorCode.AUDIT_INTEGRITY_BREAK,
    'Audit integrity check failed',
    { sequence: broken.sequence, class: broken.break_class },
  );
}

/** Throws the identity-opaque denial unless the stated purpose is still authorized. */
export async function revalidateExportPurpose(
  prisma: PrismaService,
  actor: AuditExportActor,
  snapshot: { id: string; purpose: string; organization_id: string | null },
  manifestPurpose: unknown,
): Promise<void> {
  const reason = await denialReason(
    prisma,
    actor,
    snapshot.purpose,
    manifestPurpose,
  );
  if (reason === null) return;
  logger.warn(JSON.stringify({ event: 'audit.export.purpose_denied', reason }));
  await writeAuditDisclosureReceipt(prisma, {
    tenantId: actor.tenantId,
    organizationId: snapshot.organization_id,
    actorId: actor.userId,
    support: actor.support,
    kind: 'DENIED',
    route: DOWNLOAD_ROUTE,
    purpose: snapshot.purpose,
    snapshotId: snapshot.id,
    grantId: actor.grantId,
    correlationId: actor.correlationId,
  }).catch(() =>
    logger.error('audit.export.purpose_denied receipt not persisted'),
  );
  throw auditDisclosureDenied();
}
