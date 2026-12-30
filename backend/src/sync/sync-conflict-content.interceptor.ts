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
import {
  redactConflictBody,
  redactConflictError,
} from './sync-conflict-content.helper';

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
      roles: req.userRoles,
    });
    return next.handle().pipe(
      catchError((error: unknown) =>
        from(redactConflictError(error, reader)).pipe(
          mergeMap((safe) => throwError(() => safe)),
        ),
      ),
      mergeMap((body: unknown) => from(redactConflictBody(body, reader))),
    );
  }
}
