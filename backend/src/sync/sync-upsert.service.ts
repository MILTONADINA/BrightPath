import {
  Injectable,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SyncableTable } from './sync-helper.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { validateSyncDto } from './sync-upsert.helpers';
import {
  upsertAttendance,
  upsertGrade,
  SyncUpsertResult,
} from './sync-upsert.runners';
import { upsertClinicVisit } from './sync-clinic.runner';
import { upsertSecurityRound } from './sync-security-round.runner';
import { assertSyncUpsertAuthorized } from './sync-upsert-authz';
import { admitTenantLocalClient } from '../domain-persistence/tenant-archive-admission.helper';

export type { SyncUpsertResult } from './sync-upsert.runners';

/**
 * Persists offline-created/updated sync records with: per-table field
 * whitelisting (mass-assignment guard), mandatory tenant scoping + FK ownership
 * validation (no cross-tenant writes), client-UUID idempotency, and
 * server-authoritative last-write-wins conflict resolution (409 + server record
 * when the client's base version is stale). students/classes have no DTO ⇒ they
 * stay read-only for sync (portal-managed). The per-table upsert logic lives in
 * sync-upsert.runners.ts; this service validates + dispatches.
 */
@Injectable()
export class SyncUpsertService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly audit: AuditService,
  ) {}

  async upsert(
    table: SyncableTable,
    raw: Record<string, unknown>,
    userId: string,
    tenantId: string,
    roles?: string[],
  ): Promise<SyncUpsertResult> {
    // Per-table role gate mirroring the online CREATE @Roles sets — the coarse
    // SYNC_WRITE_ROLES allowlist is not authorization for THIS table (e.g. a
    // NURSE may push clinic visits but not forge attendance). grades is absent
    // (self-authorized in upsertGrade). Applied on BOTH create and update.
    assertSyncUpsertAuthorized(table, roles);
    await admitTenantLocalClient(this.prisma, tenantId); // FR-011: archived tenant => no replay
    if (table === 'attendance_records') {
      const dto = await validateSyncDto(SyncPushAttendanceDto, raw);
      return upsertAttendance(
        this.prisma,
        this.audit,
        dto,
        userId,
        tenantId,
        roles,
      );
    }
    if (table === 'grades') {
      const dto = await validateSyncDto(SyncPushGradeDto, raw);
      return upsertGrade(this.prisma, this.audit, dto, userId, tenantId, roles);
    }
    if (table === 'clinic_visits') {
      const dto = await validateSyncDto(SyncPushClinicVisitDto, raw);
      return upsertClinicVisit(this.prisma, this.audit, dto, userId, tenantId);
    }
    if (table === 'security_rounds') {
      const dto = await validateSyncDto(SyncPushSecurityRoundDto, raw);
      return upsertSecurityRound(
        this.prisma,
        this.audit,
        dto,
        userId,
        tenantId,
        roles,
      );
    }
    throw new BadRequestException(
      `Table '${table}' is read-only for sync push`,
    );
  }
}
