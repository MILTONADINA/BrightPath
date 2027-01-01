import { StreamableFile } from '@nestjs/common';
import { Readable } from 'stream';
import type { Response } from 'express';
import { beforeWrite } from '../common/errors/before-write.helper';
import { UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_AUDIT_CAPABILITIES,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { AuditExportService } from './audit-export.service';
import type { AuditExportActor } from './audit-export.helper';
import {
  resolveSecurityAuditActor,
  type SecurityAuditRequest,
} from './security-audit-actor.helper';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';

/**
 * BP-AUDIT-EXPORT-001 evidence export (FR-001, FR-002, FR-005). Every route
 * needs the distinct `audit.export` capability (the stored school grant,
 * FR-001) and, for support principals, an active exceptional grant;
 * a denial is identity-opaque. Disabled in FIRST_SCHOOL_PORTAL_V1. Online
 * only: responses are never cacheable.
 */
export const EXPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.PLATFORM_ADMIN,
] as const;

/** Resolves the export actor of SecurityAuditController; dependencies are passed in. */
export function securityAuditExportActor(
  prisma: PrismaService,
  capabilities: SecurityAuditCapabilitySource,
  req: SecurityAuditRequest,
  route: string,
  tenantId?: string,
  purpose?: string,
) {
  // A refused actor did none of the act: the key stays free for a retry.
  return beforeWrite(() =>
    resolveSecurityAuditActor(prisma, capabilities, req, {
      operation: 'EXPORT',
      capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
      requestedTenantId: tenantId,
      route,
      purpose,
    }),
  );
}

/** Opens the export (receipt first) and streams it uncacheable. */
export async function streamAuditExportDownload(
  exports: AuditExportService,
  actor: AuditExportActor,
  id: string,
  res: Response,
) {
  const artifact = await exports.openDownload(actor, id);
  res.setHeader('Cache-Control', 'no-store');
  return new StreamableFile(Readable.from(artifact.body), {
    type: 'application/x-ndjson',
    disposition: attachmentDisposition(artifact.filename),
  });
}
