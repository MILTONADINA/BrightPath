import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';

/**
 * Build the lifecycle scope from the verified principal: tenant and actor from
 * the session, roles effective in the requested exact school leaf. The school
 * is validated as an operational leaf by the authority helper of every step.
 */
export async function resolveFileLifecycleScope(
  prisma: PrismaService,
  req: Request,
  organizationId: string,
): Promise<FileLifecycleScope> {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorId = requireActorId(req.user?.sub);
  const rows = await resolveActorRoleRows(prisma, tenantId, actorId);
  return {
    tenantId,
    organizationId,
    actorId,
    roles: rolesEffectiveInOrganization(rows, organizationId),
  };
}

/** Safe headers for proxied bytes: forced download, no sniffing, no caching. */
export function promotedContentHeaders(
  mimeType: string,
): Record<string, string> {
  return {
    'Content-Type': mimeType,
    'Content-Disposition': attachmentDisposition('download'),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
}
