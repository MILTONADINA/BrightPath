import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { catchError, from, mergeMap, Observable, throwError } from 'rxjs';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import { isSyncOperationId } from './dto/sync-operation-batch-item.dto';
import {
  ConflictReader,
  redactConflictBody,
  redactConflictError,
} from './sync-conflict-content.helper';
import type { SyncableTable } from './sync-helper.service';
import { SYNC_OPERATION_CATALOGUE } from './sync-operation-catalogue';

/**
 * Feature 57 FR-032: the one place a sync route's answer leaves with a server
 * record in it (a 409, a conflict read, a resolution result). The stored
 * conflict keeps both versions; only what this caller is sent is narrowed.
 */
@Injectable()
export class SyncConflictContentInterceptor implements NestInterceptor {
  constructor(private readonly moduleRef: ModuleRef) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    // Resolved only when an answer carries a record.
    const reader = () => ({
      prisma: this.moduleRef.get(PrismaService, { strict: false }),
      tenantId: requireTenantId(req.user.tenant_id),
      userId: req.user.sub,
    });
    const source = { reader, table: () => conflictTable(req, reader) };
    return next.handle().pipe(
      catchError((error: unknown) =>
        from(redactConflictError(error, source)).pipe(
          mergeMap((safe) => throwError(() => safe)),
        ),
      ),
      mergeMap((body: unknown) => from(redactConflictBody(body, source))),
    );
  }
}

/**
 * Which table's row an answer carries, never guessed from the row's shape: the
 * record routes' :table, the intent's catalogue operation, or the operation of
 * the stored conflict the conflict routes name.
 */
async function conflictTable(
  req: RoleScopedRequest,
  reader: () => ConflictReader,
): Promise<SyncableTable | null> {
  const params = (req.params ?? {}) as Record<string, string | undefined>;
  if (params.table) return params.table as SyncableTable;
  let operation: unknown = (req.body as { operation_id?: unknown } | undefined)
    ?.operation_id;
  if (params.conflictId) {
    const { prisma, tenantId } = reader();
    const stored = await prisma.sync_conflicts.findFirst({
      where: { id: params.conflictId, tenant_id: tenantId },
      select: { operation_id: true },
    });
    operation = stored?.operation_id;
  }
  return typeof operation === 'string' && isSyncOperationId(operation)
    ? SYNC_OPERATION_CATALOGUE[operation].table
    : null;
}
