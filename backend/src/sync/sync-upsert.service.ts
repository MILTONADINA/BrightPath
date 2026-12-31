import {
  Injectable,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { AuditService } from '../audit/audit.service';
import { SyncableTable } from './sync-helper.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { validateSyncDto } from './sync-upsert.helpers';
import {
  upsertAttendance,
  upsertGrade,
  SyncUpsertResult,
} from './sync-upsert.runners';
import { upsertSecurityRound } from './sync-security-round.runner';
import { assertSyncOperationAdmissible } from './sync-operation-admission.helper';
import { assertSyncUpsertAuthorized } from './sync-upsert-authz';
import { syncGradeAuthority } from './sync-grade-authority.helper';
import { admitTenantLocalClient } from '../domain-persistence/tenant-archive-admission.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import {
  SECURITY_CAPABILITY_GRANTS,
  type SecurityCapabilityGrantSource,
} from '../security-ops/security-operations-capability.guard';
import { UPSERT_ROLE_MAP } from './sync-upsert-authz';
import { NO_TARGET_ANSWER, SyncTargetAdmitted } from './sync-target-admitted';

export type { SyncUpsertResult } from './sync-upsert.runners';

/**
 * Persists offline-created/updated sync records with: per-table field
 * whitelisting (mass-assignment guard), mandatory tenant scoping + FK ownership
 * validation (no cross-tenant writes), client-UUID idempotency, and
 * version-checked writes (409 + server record when the client's base version
 * is stale, or missing on a write over a stored row). students/classes have no DTO ⇒ they
 * stay read-only for sync (portal-managed). The per-table upsert logic lives in
 * sync-upsert.runners.ts; this service validates + dispatches.
 */
@Injectable()
export class SyncUpsertService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly audit: AuditService,
    // The grant source POST /security-ops/rounds consults (OWNER-GRANT-001).
    // None is bound yet, so a synced round is refused exactly as the direct
    // route refuses it.
    @Optional()
    @Inject(SECURITY_CAPABILITY_GRANTS)
    private readonly securityGrants?: SecurityCapabilityGrantSource,
  ) {}

  async upsert(
    table: SyncableTable,
    raw: Record<string, unknown>,
    userId: string,
    tenantId: string,
    roles?: string[],
    // BPB-API-REPLAY (feature 56) / FR-011 (feature 57): the caller's
    // transaction client, so the effect commits with its intent record.
    db: JoinableDbClient = this.prisma,
    // POST /sync/intents: the base-version answer, run only once the table's
    // authorization has admitted the caller for this target.
    admitted: SyncTargetAdmitted = NO_TARGET_ANSWER,
    captureSchool?: string,
  ): Promise<SyncUpsertResult> {
    // Per-table role gate mirroring the online CREATE @Roles sets — the coarse
    // SYNC_WRITE_ROLES allowlist is not authorization for THIS table (e.g. a
    // NURSE may push clinic visits but not forge attendance). grades is absent:
    // it is admitted by the direct route's BP-GRADE-DRAFT-001 grant and
    // narrowing (sync-grade-authority.helper). Applied on create and update.
    if (table !== 'attendance_records' || !captureSchool)
      assertSyncUpsertAuthorized(table, roles);
    await admitTenantLocalClient(db, tenantId); // FR-011: archived tenant => no replay
    if (table === 'attendance_records') {
      const dto = await validateSyncDto(SyncPushAttendanceDto, raw);
      return upsertAttendance(
        db,
        this.audit,
        dto,
        userId,
        tenantId,
        roles,
        admitted,
        captureSchool,
      );
    }
    if (table === 'grades') {
      const dto = await validateSyncDto(SyncPushGradeDto, raw);
      const authority = syncGradeAuthority(
        this.prisma,
        this.audit,
        tenantId,
        userId,
        roles,
      );
      return upsertGrade(
        db,
        this.audit,
        dto,
        userId,
        tenantId,
        authority,
        admitted,
      );
    }
    if (table === 'security_rounds') {
      // The direct route's capability rule, before any record read.
      await assertSyncOperationAdmissible(
        { table, action: 'upsert' },
        this.securityGrants,
        tenantId,
        userId,
        this.prisma,
      );
      const dto = await validateSyncDto(SyncPushSecurityRoundDto, raw);
      const scope = await resolveActorCapabilityOrganizationScope(
        this.prisma,
        tenantId,
        userId,
        UPSERT_ROLE_MAP.security_rounds ?? [],
      );
      return upsertSecurityRound(
        db,
        this.audit,
        dto,
        userId,
        tenantId,
        roles,
        scope,
        admitted,
      );
    }
    throw new BadRequestException(
      `Table '${table}' is read-only for sync push`,
    );
  }
}
