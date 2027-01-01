import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import type { AuditCheckpointRef } from '../common/graph-security-audit-policy-helper';
import { auditExportRequestDigest } from './security-audit.helper';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';

/** The authorized caller of an export operation (resolved by the controller). */
export interface AuditExportActor {
  tenantId: string;
  userId: string;
  support: boolean;
  grantId: string | null;
  organizationScope: ActorOrganizationScope;
  correlationId: string | null;
  /**
   * The route's decision again, on current data, for a long download; rejects
   * when it no longer holds. Without it a download stops at the next boundary.
   */
  revalidate?: (organizationId: string | null) => Promise<void>;
  /** The stored authority and second factor, read on the writing transaction. */
  revalidateInWrite?: (
    organizationId: string | null,
    tx: unknown,
  ) => Promise<void>;
}

/** Another tenant's or school's snapshot is identity-opaque 404. */
export function auditExportNotFound(): DomainException {
  return new DomainException(
    ErrorCode.AUDIT_EXPORT_NOT_FOUND,
    'Export not found',
  );
}

/**
 * A SCHOOL export needs authority in that leaf school; a TENANT export needs
 * tenant-wide authority. A NULL organization is never a wildcard.
 */
export function assertAuditExportScope(
  actor: AuditExportActor,
  organizationId: string | null,
): void {
  const covered =
    organizationId === null
      ? actor.organizationScope.tenantWide
      : scopeCoversOrganization(actor.organizationScope, organizationId);
  if (!covered) throw auditExportNotFound();
}

export async function loadScopedSnapshot(
  prisma: PrismaService,
  actor: AuditExportActor,
  snapshotId: string,
) {
  const snapshot = await prisma.audit_export_snapshots.findFirst({
    where: { id: snapshotId, tenant_id: actor.tenantId },
  });
  if (!snapshot) throw auditExportNotFound();
  assertAuditExportScope(actor, snapshot.organization_id);
  return snapshot;
}

/**
 * The stream scope of a snapshot. audit_logs.school_id is schools.id, so a
 * SCHOOL export resolves its leaf organization to the school row first; an
 * unresolvable school discloses nothing (never widened to the tenant).
 */
export async function cohortScopeFor(
  prisma: PrismaService,
  tenantId: string,
  snapshot: {
    organization_id: string | null;
    window_start: Date;
    window_end: Date;
  },
) {
  const school = snapshot.organization_id
    ? await prisma.schools.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: snapshot.organization_id,
        },
        select: { id: true },
      })
    : null;
  return {
    tenantId,
    schoolScoped: snapshot.organization_id !== null,
    schoolId: school?.id ?? null,
    windowStart: snapshot.window_start,
    windowEnd: snapshot.window_end,
  };
}

export function exportRequestDigestFor(
  actor: AuditExportActor,
  dto: SecurityAuditCreateExportDto,
  windowStart: Date,
  windowEnd: Date,
): string {
  return auditExportRequestDigest({
    actor: actor.userId,
    organization_id: dto.organization_id ?? null,
    purpose: dto.purpose,
    purpose_reference: dto.purpose_reference,
    recipient: dto.recipient,
    destination: dto.destination,
    window_start: windowStart.toISOString(),
    window_end: windowEnd.toISOString(),
  });
}

/** Checkpoint custody outage refuses the export with a typed unavailable. */
export async function auditCheckpointOrUnavailable(
  write: () => Promise<AuditCheckpointRef | null>,
): Promise<AuditCheckpointRef> {
  let checkpoint: AuditCheckpointRef | null = null;
  try {
    checkpoint = await write();
  } catch {
    checkpoint = null;
  }
  if (!checkpoint) {
    throw new DomainException(
      ErrorCode.AUDIT_CHECKPOINT_UNAVAILABLE,
      'Audit evidence export is temporarily unavailable',
    );
  }
  return checkpoint;
}

/** Public view: status, completeness and manifest; never facts or payload. */
export function snapshotView(row: {
  id: string;
  purpose: string;
  scope_kind: string;
  organization_id: string | null;
  window_start: Date;
  window_end: Date;
  upper_sequence: bigint;
  declared_total: bigint;
  completeness: string;
  policy_version: string;
  manifest: unknown;
  manifest_digest: string;
  expires_at: Date;
  created_at: Date;
}) {
  const expired = row.expires_at.getTime() <= Date.now();
  return {
    id: row.id,
    status: expired ? 'EXPIRED' : 'READY',
    purpose: row.purpose,
    scope_kind: row.scope_kind,
    organization_id: row.organization_id,
    window_start: row.window_start.toISOString(),
    window_end: row.window_end.toISOString(),
    upper_sequence: Number(row.upper_sequence),
    declared_total: Number(row.declared_total),
    completeness: row.completeness,
    policy_version: row.policy_version,
    manifest_digest: row.manifest_digest,
    manifest: row.manifest,
    expires_at: row.expires_at.toISOString(),
    created_at: row.created_at.toISOString(),
  };
}
