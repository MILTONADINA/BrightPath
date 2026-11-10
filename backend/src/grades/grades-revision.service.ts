import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateGradeRevisionDto,
  GradeRevisionAction,
  GradeRevisionHistoryQueryDto,
} from './dto/grade-revision.dto';
import { GradesOwnershipService } from './grades-ownership.service';
import { logGradeMutation } from './grade-audit.helper';
import { GRADE_REVISION_POLICY } from './grades-revision-policy';
import {
  loadRevisionGrade,
  notFoundGrade,
  requireRoleInGradeSchool,
} from './grades-revision-target.helper';
import { computeCorrectionValues } from './grades-revision-values.helper';

/**
 * Proposes and lists grade corrections and withdrawals (BP-GRADE-CORRECT-001,
 * BP-GRADE-WITHDRAW-001). A proposal changes nothing on the grade; only an
 * approval applies it (see decideGradeRevision).
 */
@Injectable()
export class GradesRevisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ownership: GradesOwnershipService,
  ) {}

  async requestRevision(
    gradeId: string,
    tenantId: string,
    dto: CreateGradeRevisionDto,
    userId: string,
    roles?: string[],
  ) {
    const reason = dto.reason.trim();
    if (reason.length === 0) {
      throw new BadRequestException('A reason is required');
    }
    // Idempotent replay: the same requester and client key returns the original
    // revision, even after an approval has changed the grade.
    const replay = await this.findByClientKey(tenantId, userId, dto.client_key);
    if (replay) return this.assertSameRequest(replay, gradeId, dto.action);

    const grade = await loadRevisionGrade(this.prisma, gradeId, tenantId);
    if (!grade || grade.deleted_at) throw notFoundGrade(gradeId);
    await this.ownership.assertCanMutate(gradeId, tenantId, userId, roles);
    if (!grade.verified_at) {
      throw new ConflictException(
        'Only a published grade can be corrected or withdrawn',
      );
    }
    // Expected-version compare-and-set (BP-GRADE-CORRECT-001, FR-010): the
    // requester's base must still be the grade's current version.
    if (
      dto.base_version !== undefined &&
      grade.updated_at.getTime() !== new Date(dto.base_version).getTime()
    ) {
      throw new ConflictException({
        code: 'GRADE.STALE_BASE_VERSION',
        message:
          'This grade changed after you opened it. No correction was recorded; reload to see the current value.',
        current_version: grade.updated_at.toISOString(),
      });
    }
    const values =
      dto.action === 'CORRECT'
        ? await computeCorrectionValues(this.prisma, tenantId, grade, dto)
        : null;
    try {
      const revision = await this.prisma.grade_revisions.create({
        data: {
          tenant_id: tenantId,
          organization_id: grade.organizationId,
          grade_id: gradeId,
          action: dto.action,
          prior_marks_obtained: grade.marks_obtained,
          prior_max_marks: grade.max_marks,
          prior_letter_grade: grade.letter_grade,
          prior_remarks: grade.remarks,
          new_marks_obtained: values?.marks_obtained ?? null,
          new_max_marks: values?.max_marks ?? null,
          new_letter_grade: values?.letter_grade ?? null,
          new_remarks: values?.remarks ?? null,
          reason,
          client_key: dto.client_key,
          requested_by: userId,
        },
      });
      logGradeMutation(this.audit, tenantId, userId, 'UPDATE', gradeId, {
        operation: 'revision-requested',
        action: dto.action,
        revisionId: revision.id,
      });
      return revision;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // A concurrent identical request won the key, or another revision is
      // already pending for this grade (partial unique index).
      const raced = await this.findByClientKey(
        tenantId,
        userId,
        dto.client_key,
      );
      if (raced) return this.assertSameRequest(raced, gradeId, dto.action);
      throw new ConflictException(
        'A correction or withdrawal is already pending for this grade',
      );
    }
  }

  async listRevisions(
    gradeId: string,
    tenantId: string,
    userId: string,
    query: GradeRevisionHistoryQueryDto,
  ) {
    const grade = await loadRevisionGrade(this.prisma, gradeId, tenantId);
    if (!grade) throw notFoundGrade(gradeId);
    await requireRoleInGradeSchool(
      this.prisma,
      tenantId,
      userId,
      GRADE_REVISION_POLICY.historyReaderRoles,
      grade.organizationId,
    );
    const take = Math.min(
      query.limit ?? GRADE_REVISION_POLICY.historyPageDefaultLimit,
      GRADE_REVISION_POLICY.historyPageMaxLimit,
    );
    return this.prisma.grade_revisions.findMany({
      where: {
        tenant_id: tenantId,
        grade_id: gradeId,
        organization_id: grade.organizationId,
      },
      orderBy: [{ requested_at: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  private findByClientKey(tenantId: string, userId: string, clientKey: string) {
    return this.prisma.grade_revisions.findFirst({
      where: {
        tenant_id: tenantId,
        requested_by: userId,
        client_key: clientKey,
      },
    });
  }

  private assertSameRequest(
    existing: { grade_id: string; action: string },
    gradeId: string,
    action: GradeRevisionAction,
  ) {
    if (existing.grade_id !== gradeId || existing.action !== action) {
      throw new ConflictException(
        'This client key was already used for a different request',
      );
    }
    return existing;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
