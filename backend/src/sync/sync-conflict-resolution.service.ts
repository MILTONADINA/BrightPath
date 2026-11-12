import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  JoinableDbClient,
  SERIALIZABLE_TX,
} from '../common/joined-transaction.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SyncConflictResolutionDto } from './dto/sync-conflict-resolution.dto';
import { loadAuthorizedConflict } from './sync-conflict-access.helper';
import { StoredConflict } from './sync-conflict-store.helper';
import { conflictView, resolutionResult } from './sync-conflict-view.helper';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { applyAuthoredVersion } from './sync-conflict-apply.helper';
import { SyncOperationDescriptor } from './sync-operation-catalogue';
import { SyncUpsertService } from './sync-upsert.service';

const RESOLUTION_SELECT = {
  conflict_version: true,
  resolver_id: true,
  action: true,
  intent_id: true,
  idempotency_key: true,
  authored_version: true,
  server_version: true,
  created_at: true,
} as const;

/**
 * FR-021: reads a conflict and appends versioned resolutions. The resolver is
 * re-authorized now for the underlying domain operation; the resolution row,
 * the domain write it may cause and its audit row are one transaction, and
 * UNIQUE (conflict_id, version) is the compare-and-set between concurrent
 * resolvers. Both retained versions are never overwritten.
 */
@Injectable()
export class SyncConflictResolutionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly helper: SyncHelperService,
    private readonly upsertService: SyncUpsertService,
    private readonly deleteAuthz: SyncDeleteAuthzService,
  ) {}

  async get(conflictId: string, tenantId: string, userId: string) {
    const { conflict } = await loadAuthorizedConflict(
      this.prisma,
      tenantId,
      userId,
      conflictId,
    );
    const resolutions = await this.prisma.sync_conflict_resolutions.findMany({
      where: { tenant_id: tenantId, conflict_id: conflict.id },
      select: RESOLUTION_SELECT,
      orderBy: { conflict_version: 'asc' },
      take: 100,
    });
    return conflictView(conflict, resolutions);
  }

  async resolve(
    conflictId: string,
    dto: SyncConflictResolutionDto,
    userId: string,
    tenantId: string,
    roles?: string[],
  ) {
    const { conflict, descriptor } = await loadAuthorizedConflict(
      this.prisma,
      tenantId,
      userId,
      conflictId,
    );
    try {
      return await this.prisma.$transaction(
        (tx) => this.append(tx, conflict, descriptor, dto, userId, roles),
        SERIALIZABLE_TX,
      );
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        (err.code === 'P2002' || err.code === 'P2034')
      ) {
        throw new DomainException(
          ErrorCode.SYNC_CONFLICT,
          'The conflict was resolved concurrently; reload it before resolving',
        );
      }
      throw err;
    }
  }

  private async append(
    tx: JoinableDbClient,
    conflict: StoredConflict,
    descriptor: SyncOperationDescriptor,
    dto: SyncConflictResolutionDto,
    userId: string,
    roles?: string[],
  ) {
    const tenantId = conflict.tenant_id;
    const replay = await tx.sync_conflict_resolutions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      select: RESOLUTION_SELECT,
    });
    if (replay) {
      // ZERO_OR_ONE: the same resolution intent answers the first result.
      if (
        replay.idempotency_key !== dto.idempotency_key ||
        replay.action !== dto.action ||
        replay.conflict_version !== dto.resolution_version
      ) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          message: 'This intent is already bound to different request content.',
        });
      }
      return resolutionResult(conflict, replay);
    }
    const appended = await tx.sync_conflict_resolutions.count({
      where: { tenant_id: tenantId, conflict_id: conflict.id },
    });
    if (dto.resolution_version !== appended + 1) {
      throw new DomainException(
        ErrorCode.SYNC_CONFLICT,
        'The named conflict version is stale; reload the conflict',
        { resolution_version: appended + 1 },
      );
    }
    if (dto.action === 'APPLY_AUTHORED') {
      await applyAuthoredVersion(
        {
          helper: this.helper,
          upsertService: this.upsertService,
          deleteAuthz: this.deleteAuthz,
        },
        tx,
        conflict,
        descriptor,
        userId,
        roles,
      );
    }
    const row = await tx.sync_conflict_resolutions.create({
      data: {
        tenant_id: tenantId,
        conflict_id: conflict.id,
        conflict_version: dto.resolution_version,
        resolver_id: userId,
        intent_id: dto.intent_id,
        idempotency_key: dto.idempotency_key,
        action: dto.action,
        authored_version: conflict.authored_version as Prisma.InputJsonValue,
        server_version: conflict.server_version ?? undefined,
      },
      select: RESOLUTION_SELECT,
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'sync.conflict.resolve',
        resource_type: 'SyncConflict',
        resource_id: conflict.id,
        school_id: conflict.organization_id,
        changes: {
          capability: 'sync.conflict.resolve',
          resolution_version: dto.resolution_version,
          action: dto.action,
        },
        status: 'success',
      },
    });
    return resolutionResult(conflict, row);
  }
}
