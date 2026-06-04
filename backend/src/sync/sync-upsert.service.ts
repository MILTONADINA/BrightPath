import {
  Injectable,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncableTable } from './sync-helper.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import {
  validateSyncDto,
  assertNoConflict,
  assertOwnedInTenant,
} from './sync-upsert.helpers';

export interface SyncUpsertResult {
  success: true;
  id: string;
  server_updated_at: string;
  created: boolean;
}

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * Persists offline-created/updated sync records with: per-table field
 * whitelisting (mass-assignment guard), mandatory tenant scoping + FK ownership
 * validation (no cross-tenant writes), client-UUID idempotency, and
 * server-authoritative last-write-wins conflict resolution (409 + server record
 * when the client's base version is stale). students/classes have no DTO ⇒ they
 * stay read-only for sync (portal-managed).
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
  ): Promise<SyncUpsertResult> {
    if (table === 'attendance_records') {
      const dto = await validateSyncDto(SyncPushAttendanceDto, raw);
      return this.upsertAttendance(dto, userId, tenantId);
    }
    if (table === 'grades') {
      const dto = await validateSyncDto(SyncPushGradeDto, raw);
      return this.upsertGrade(dto, userId, tenantId);
    }
    throw new BadRequestException(
      `Table '${table}' is read-only for sync push`,
    );
  }

  private result(
    id: string,
    updatedAt: Date,
    created: boolean,
  ): SyncUpsertResult {
    return {
      success: true,
      id,
      server_updated_at: updatedAt.toISOString(),
      created,
    };
  }

  private log(
    tenantId: string,
    userId: string,
    action: 'CREATE' | 'UPDATE',
    resourceId: string,
    resourceType = 'AttendanceRecord',
  ): void {
    this.audit.log({
      tenantId,
      userId,
      action,
      resourceType,
      resourceId,
      changes: { via: 'offline-sync' },
    });
  }

  private async upsertAttendance(
    dto: SyncPushAttendanceDto,
    userId: string,
    tenantId: string,
  ): Promise<SyncUpsertResult> {
    await assertOwnedInTenant(
      this.prisma,
      'classes',
      dto.class_id,
      tenantId,
      'Class',
    );
    return this.prisma.$transaction(async (tx) => {
      const existing =
        (await tx.attendance_records.findFirst({
          where: { id: dto.id, tenant_id: tenantId },
        })) ??
        (await tx.attendance_records.findFirst({
          where: {
            tenant_id: tenantId,
            class_id: dto.class_id,
            date: new Date(dto.date),
          },
        }));
      if (existing) {
        assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
        const u = await tx.attendance_records.update({
          where: { id: existing.id },
          data: {
            status: dto.status ?? existing.status,
            notes: dto.notes ?? existing.notes,
            updated_at: new Date(),
          },
        });
        this.log(tenantId, userId, 'UPDATE', existing.id);
        return this.result(existing.id, u.updated_at, false);
      }
      const c = await tx.attendance_records.create({
        data: {
          id: dto.id,
          class_id: dto.class_id,
          date: new Date(dto.date),
          status: dto.status ?? 'draft',
          notes: dto.notes ?? null,
          tenant_id: tenantId,
          marked_by: userId,
          marked_at: new Date(),
          updated_at: new Date(),
        },
      });
      this.log(tenantId, userId, 'CREATE', c.id);
      return this.result(c.id, c.updated_at, true);
    }, SERIALIZABLE);
  }

  private async upsertGrade(
    dto: SyncPushGradeDto,
    userId: string,
    tenantId: string,
  ): Promise<SyncUpsertResult> {
    if (dto.marks_obtained > dto.max_marks) {
      throw new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        'marks_obtained exceeds max_marks',
        { marks_obtained: dto.marks_obtained, max_marks: dto.max_marks },
      );
    }
    await assertOwnedInTenant(
      this.prisma,
      'students',
      dto.student_id,
      tenantId,
      'Student',
    );
    await assertOwnedInTenant(
      this.prisma,
      'assessments',
      dto.assessment_id,
      tenantId,
      'Assessment',
    );
    return this.prisma.$transaction(async (tx) => {
      const existing =
        (await tx.grades.findFirst({
          where: { id: dto.id, tenant_id: tenantId, deleted_at: null },
        })) ??
        (await tx.grades.findFirst({
          where: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            subject_id: dto.subject_id,
            assessment_id: dto.assessment_id,
            term_id: dto.term_id,
            deleted_at: null,
          },
        }));
      const data = {
        marks_obtained: dto.marks_obtained,
        max_marks: dto.max_marks,
        letter_grade: dto.letter_grade ?? null,
        points: dto.points ?? null,
        remarks: dto.remarks ?? null,
      };
      if (existing) {
        assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
        const u = await tx.grades.update({
          where: { id: existing.id },
          data: { ...data, updated_at: new Date() },
        });
        this.log(tenantId, userId, 'UPDATE', existing.id, 'Grade');
        return this.result(existing.id, u.updated_at, false);
      }
      const c = await tx.grades.create({
        data: {
          id: dto.id,
          tenant_id: tenantId,
          student_id: dto.student_id,
          subject_id: dto.subject_id,
          assessment_id: dto.assessment_id,
          class_section_id: dto.class_section_id,
          term_id: dto.term_id,
          ...data,
          entered_by: userId,
          entered_at: new Date(),
          updated_at: new Date(),
        },
      });
      this.log(tenantId, userId, 'CREATE', c.id, 'Grade');
      return this.result(c.id, c.updated_at, true);
    }, SERIALIZABLE);
  }
}
