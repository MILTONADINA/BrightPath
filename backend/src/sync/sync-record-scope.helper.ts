import { BadRequestException } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ALLOWED_SYNC_TABLES, SyncableTable } from './sync-helper.service';
import { assertSyncWritePrincipal } from './sync-impersonation.helper';

/**
 * The tenant and table check every /sync/record route applies before it acts.
 * Returns the caller's tenant id; throws 400 when the tenant or table is not
 * valid for sync, and 403 for an impersonated session (every /sync/record
 * route writes: the principal acts only as itself, sync-impersonation.helper).
 */
export function requireSyncRecordTenant(
  req: AuthenticatedRequest,
  table: string,
): string {
  assertSyncWritePrincipal(req);
  const tenantId = req.user.tenant_id;
  if (!tenantId) throw new BadRequestException('Tenant context required');
  if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
    throw new BadRequestException(`Table '${table}' not allowed for sync`);
  }
  return tenantId;
}
