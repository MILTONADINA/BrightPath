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

/** Wider than the route's own UUID check, so no accepted id skips the gate. */
const CONFLICT_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

interface Target {
  kind: SyncableTable | null;
  /** Set on the conflict routes: what the caller may see of that conflict. */
  access: RecordAccess;
}

/**
 * Feature 57 FR-032: the one place a sync route's answer leaves with anything
 * about a stored record (a 409, a batch item, a conflict read, a resolution
 * result). The stored conflict keeps both versions; only what this caller is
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
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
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
   * On a conflict route the caller must be able to read the conflicted record
   * before anything is served or appended; otherwise it is a missing conflict.
   * A malformed id is left to the route's own validation.
   */
  private async target(
    req: RoleScopedRequest,
    sent: Record<string, unknown>,
    reader: () => ConflictReader,
  ): Promise<Target> {
    const conflictId = req.params?.conflictId;
    if (typeof conflictId !== 'string' || !CONFLICT_ID.test(conflictId)) {
      const kind = recordKind(req.params?.table ?? sent.operation_id);
      return { kind, access: 'READ' };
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

  private async narrow(
    answer: unknown,
    access: RecordAccess,
    sent: Record<string, unknown>,
    reader: () => ConflictReader,
  ): Promise<unknown> {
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
