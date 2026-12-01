import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  isUsableExceptionalGrant,
  type AuditDisclosurePrincipal,
} from '../common/graph-security-audit-policy-helper';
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
