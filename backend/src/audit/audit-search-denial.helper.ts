import { ForbiddenException } from '@nestjs/common';
import type { AuditService } from './audit.service';
import type { AuditSearchCaller } from './audit-search.service';

/**
 * FR-013 / US-37.5: a scope denial is audited (reason code only, no id or row)
 * before it is returned. Any other failure propagates unchanged.
 */
export async function authorizedAuditSearchWhere<T>(
  audit: AuditService,
  caller: AuditSearchCaller,
  buildWhere: () => Promise<T>,
): Promise<T> {
  try {
    return await buildWhere();
  } catch (err) {
    if (err instanceof ForbiddenException && caller.tenantId) {
      await audit.logAwait({
        tenantId: caller.tenantId,
        userId: caller.actorId ?? null,
        action: 'READ',
        resourceType: 'audit_search',
        changes: { denied: true, reason: 'AUDIT_SEARCH_SCOPE_DENIED' },
      });
    }
    throw err;
  }
}
