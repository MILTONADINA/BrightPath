import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { pullOfflineTable, pullOfflineTombstones } from './sync-pull.util';
import { softDeleteSyncRecord } from './sync-soft-delete.helper';
import {
  deleteSyncRecordAtBase,
  nameRecordConflict,
  RefusedRecordWrite,
} from './sync-record-conflict.helper';
import {
  ActorOrganizationScope,
  resolveActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';

const ALLOWED_SYNC_TABLES = [
  'attendance_records',
  'grades',
  'security_rounds',
  'students',
  'classes',
] as const;

export type SyncableTable = (typeof ALLOWED_SYNC_TABLES)[number];

export { ALLOWED_SYNC_TABLES };

@Injectable()
export class SyncHelperService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Safe, FULL-set offline-pack table pull (parameterized; no table-name
   * interpolation). Delegates to pullOfflineTable, which cursor-paginates the
   * whole roster — the prior fixed LIMIT 100 silently dropped every row past 100
   * from the device (the timestamp cursor can't resume a bare LIMIT).
   */
  async queryTableSafe(
    table: string,
    tenantId: string,
    since: Date | null,
    scope: ActorOrganizationScope,
  ): Promise<unknown[]> {
    return pullOfflineTable(this.prisma, table, tenantId, since, scope);
  }

  /**
   * FR-028 / ADR-006: a pull names exactly ONE school leaf. The caller's CURRENT
   * authority for it is read from its own role rows; a school the actor holds no
   * role in, and a school that is not in the tenant, are the same 403 (no
   * existence oracle). The returned scope is that one school, so the pull SQL
   * can never carry another school's rows, even for a tenant-wide actor.
   */
  async resolvePullScope(
    tenantId: string,
    userId: string,
    schoolId: string,
  ): Promise<ActorOrganizationScope> {
    const held = await resolveActorOrganizationScope(
      this.prisma,
      tenantId,
      userId,
    );
    const inTenant = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!inTenant || !scopeCoversOrganization(held, schoolId)) {
      throw new ForbiddenException(
        'Your role is not scoped to that school for an offline pack',
      );
    }
    return { tenantWide: false, organizationIds: [schoolId] };
  }

  /**
   * Incremental tombstone pull for a soft-deletable roster table (students,
   * staff, classes). Returns the ids tombstoned since `since` so the device can
   * evict rows the live pull no longer returns. [] for non-tombstoned tables.
   */
  async queryTombstonesSafe(
    table: string,
    tenantId: string,
    since: Date,
    scope: ActorOrganizationScope,
  ): Promise<string[]> {
    return pullOfflineTombstones(this.prisma, table, tenantId, since, scope);
  }

  /**
   * Safe delete of an offline-synced record using Prisma tagged template
   * literals (parameterized — no table-name interpolation).
   *
   * `grades` and `students` carry a `deleted_at` column, so those are
   * soft-deleted (tombstoned). `classes` is soft-DEACTIVATED via its
   * `is_active` flag — it has no `deleted_at`, but `is_active` is its domain
   * soft-delete flag, so it mirrors the REST ClassesService.remove() (which
   * only flips is_active, never deletes the row — a hard DELETE would FK-500 on
   * attendance.class_id and cascade away child history). `attendance_records`
   * and `security_rounds` have NO soft-delete column at all, so a SET
   * deleted_at UPDATE there would error (or silently no-op) and the offline
   * delete would never take effect — they get a real tenant-scoped hard DELETE
   * so the row is actually removed.
   */
  async softDeleteSafe(
    table: SyncableTable,
    id: string,
    tenantId: string,
    actorUserId: string,
    db: JoinableDbClient = this.prisma,
  ): Promise<void> {
    await softDeleteSyncRecord(db, table, id, tenantId, actorUserId);
  }

  /** FR-032: a record-route delete follows the update rule (base version). */
  deleteAtBase(
    table: SyncableTable,
    id: string,
    tenantId: string,
    actorUserId: string,
    base: string | undefined,
  ): Promise<void> {
    return deleteSyncRecordAtBase(
      this.prisma,
      table,
      id,
      tenantId,
      actorUserId,
      base,
    );
  }

  /** FR-032: a record-route 409 names the server conflict it stored. */
  nameRecordConflict(
    err: unknown,
    write: RefusedRecordWrite,
  ): Promise<unknown> {
    return nameRecordConflict(this.prisma, err, write);
  }

  /**
   * Safe updated_at touch using Prisma tagged template literals.
   */
  async touchUpdatedAtSafe(
    table: SyncableTable,
    id: string,
    tenantId: string,
  ): Promise<void> {
    switch (table) {
      case 'attendance_records':
        await this.prisma
          .$executeRaw`UPDATE attendance_records SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'grades':
        await this.prisma
          .$executeRaw`UPDATE grades SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'security_rounds':
        await this.prisma
          .$executeRaw`UPDATE security_rounds SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'students':
        await this.prisma
          .$executeRaw`UPDATE students SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'classes':
        await this.prisma
          .$executeRaw`UPDATE classes SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
    }
  }
}
