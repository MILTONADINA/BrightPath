import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { catchError, from, mergeMap, Observable, throwError } from 'rxjs';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_CAPABILITY_GRANTS,
  type SecurityCapabilityGrantSource,
} from '../security-ops/security-operations-capability.guard';
import { loadAuthorizedConflict } from './sync-conflict-access.helper';
import {
  isRow,
  redactBatchItem,
  redactConflictBody,
  redactConflictError,
  storedRecordId,
} from './sync-conflict-content.helper';
import {
  recordAccess,
  recordKind,
  type ConflictReader,
  type RecordAccess,
} from './sync-conflict-read-rule.helper';
import type { SyncableTable } from './sync-helper.service';
import { assertSyncWritePrincipal } from './sync-impersonation.helper';

type SyncRequest = RoleScopedRequest & { method?: string };

/** Wider than the routes' own UUID checks, so no accepted id skips a gate. */
const ROUTE_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

interface Target {
  kind: SyncableTable | null;
  /** Set on the conflict routes: what the caller may see of that conflict. */
  access: RecordAccess;
}

/**
 * Feature 57 FR-032: the one place a sync route's answer leaves with anything
 * about a stored record (a 409, a batch item, an intent status, a conflict or
 * current-row read, a resolution result). The stored conflict keeps both versions; only what this caller is
 * sent is narrowed.
 */
@Injectable()
export class SyncConflictContentInterceptor implements NestInterceptor {
  constructor(
    private readonly moduleRef: ModuleRef,
    @Optional()
    @Inject(SECURITY_CAPABILITY_GRANTS)
    private readonly securityGrants?: SecurityCapabilityGrantSource,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<SyncRequest>();
    // Resolved only when an answer is about a stored record.
    const reader = (): ConflictReader => ({
      prisma: this.moduleRef.get(PrismaService, { strict: false }),
      tenantId: req.user.tenant_id ?? '',
      userId: req.user.sub,
      roles: req.userRoles,
      securityGrants: this.securityGrants,
    });
    const body: unknown = req.body;
    const sent = isRow(body) ? body : {};
    return from(this.target(req, sent, reader)).pipe(
      mergeMap(({ kind, access }) =>
        next.handle().pipe(
          catchError((error: unknown) =>
            from(
              redactConflictError(
                error,
                kind,
                req.params?.id ?? sent.record_id,
                reader,
              ),
            ).pipe(mergeMap((safe) => throwError(() => safe))),
          ),
          mergeMap((answer: unknown) =>
            from(this.narrow(answer, access, sent, reader)),
          ),
        ),
      ),
    );
  }

  /**
   * On a conflict or current-row read the caller must be able to read the
   * record before anything is served or appended; otherwise it is missing. A
   * malformed id is left to the route's own validation.
   */
  private async target(
    req: SyncRequest,
    sent: Record<string, unknown>,
    reader: () => ConflictReader,
  ): Promise<Target> {
    const conflictId = req.params?.conflictId;
    if (typeof conflictId !== 'string' || !ROUTE_ID.test(conflictId)) {
      const kind = recordKind(req.params?.table ?? sent.operation_id);
      await this.assertCurrentRowReadable(req, kind, reader);
      return { kind, access: 'READ' };
    }
    // A resolution is refused for an impersonated session before any read.
    if (req.method === 'POST') {
      assertSyncWritePrincipal(req);
    }
    const { prisma, tenantId, userId } = reader();
    const { conflict } = await loadAuthorizedConflict(
      prisma,
      tenantId,
      userId,
      conflictId,
    );
    const kind = recordKind(conflict.operation_id);
    const access = await recordAccess(
      kind,
      storedRecordId({ ...conflict }),
      reader(),
    );
    if (access === 'NONE') throw new NotFoundException('Conflict not found');
    return { kind, access };
  }

  /** GET /sync/conflicts/:table/:id answers the row itself. */
  private async assertCurrentRowReadable(
    req: SyncRequest,
    kind: SyncableTable | null,
    reader: () => ConflictReader,
  ): Promise<void> {
    const id = req.params?.id;
    if (req.method !== 'GET' || typeof id !== 'string') return;
    if (!ROUTE_ID.test(id)) return;
    if (kind !== 'attendance_records' && kind !== 'grades') return;
    if ((await recordAccess(kind, id, reader())) !== 'READ') {
      throw new NotFoundException('Record not found');
    }
  }

  /** An intent status names the conflict only to a reader of its record. */
  private async narrowStatus(
    answer: unknown,
    reader: () => ConflictReader,
  ): Promise<unknown> {
    if (!isRow(answer) || typeof answer.conflict_id !== 'string') return answer;
    const { prisma, tenantId } = reader();
    const conflict = await prisma.sync_conflicts.findFirst({
      where: { id: answer.conflict_id, tenant_id: tenantId },
    });
    const access = await recordAccess(
      recordKind(conflict?.operation_id),
      conflict ? storedRecordId({ ...conflict }) : null,
      reader(),
    );
    if (access !== 'NONE') return answer;
    const { conflict_id: _conflict, ...safe } = answer;
    return safe;
  }

  private async narrow(
    answer: unknown,
    access: RecordAccess,
    sent: Record<string, unknown>,
    reader: () => ConflictReader,
  ): Promise<unknown> {
    if (isRow(answer) && !('server_version' in answer)) {
      return this.narrowStatus(answer, reader);
    }
    if (!Array.isArray(answer)) return redactConflictBody(answer, access);
    // A batch answers one result per item, in the order sent.
    const items: unknown[] = Array.isArray(sent.items) ? sent.items : [];
    const safe: unknown[] = [];
    for (const [index, result] of answer.entries()) {
      const item = items[index];
      const kind = recordKind(isRow(item) ? item.operation_id : null);
      safe.push(await redactBatchItem(result, kind, reader));
    }
    return safe;
  }
}
