import type { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { IctAdminScope } from '../services/ict-admin-capability.guard';
import type {
  IctIntegrationChangeListQueryDto,
  IctIntegrationChangePageDto,
} from './ict-integration-changes.dto';
import {
  ICT_CHANGE_SELECT,
  ictChangeScopeWhere,
  toIctChangeResponse,
} from './ict-integration-changes.helper';

/** Keyset page of changes in the admin scope (tenant + scoped leaves). */
export async function listIctIntegrationChanges(
  prisma: PrismaService,
  scope: IctAdminScope,
  query: IctIntegrationChangeListQueryDto,
): Promise<IctIntegrationChangePageDto> {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const where = ictChangeScopeWhere(scope);
  const [rows, total] = await Promise.all([
    prisma.ict_integration_changes.findMany({
      where,
      select: ICT_CHANGE_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.ict_integration_changes.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return { data: page.data.map(toIctChangeResponse), meta: page.meta };
}

/** In-transaction audit row for a change; school id is the change's leaf. */
export function writeIctChangeAudit(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  scope: IctAdminScope,
  resourceId: string,
  organizationId: string,
  action: 'CREATE' | 'UPDATE',
  changes: Record<string, unknown>,
): Promise<void> {
  return audit.logAwait(
    {
      tenantId: scope.tenantId,
      userId: scope.actorId,
      action,
      resourceType: 'ict_integration_change',
      resourceId,
      schoolId: organizationId,
      changes,
    },
    { tx },
  );
}
