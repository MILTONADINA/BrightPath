import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { Prisma } from '@prisma/client';
import { assertNoVerifiedGradeInBatch } from './grades-verified-lock.helper';
import {
  assertGradeMarksWithinAssessmentMax,
  resolveAssessmentMaxByAssessment,
} from './grades-marks-guard.helper';
import { AuditService } from '../audit/audit.service';
import { logGradeWrite, logGradeWrites } from './grade-audit.helper';
import type { GradeWriteAction } from './grade-audit.helper';
import { bulkWriteActions } from './grade-upsert-action.helper';
import {
  assertAssessmentsAcceptGradeWrites,
  lockAssessmentsForGradeWrites,
} from './grades-assessment-write-lock.helper';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  loadBatchGradeRanges,
  upsertBulkGradeRow,
} from './grades-bulk-upsert-row.helper';
import {
  resolveBulkGradeRowOrganizations,
  resolveGradeRowOrganization,
} from './grades-row-organization.helper';

@Injectable()
export class GradesUpsertService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  /**
   * BDB-3 (soft delete): a soft-deleted grade still occupies the unique
   * (student, subject, assessment, term) slot, so a plain create would hit
   * P2002. Restore + overwrite the tombstone instead; otherwise create.
   * Returns the row and the action the write performed; the caller audits it
   * after this transaction commits (INV-DATA-011).
   */
  async createOrRestore(data: Prisma.gradesUncheckedCreateInput) {
    return this.prisma.$transaction(
      async (tx) => {
        const lockedMax = await assertAssessmentsAcceptGradeWrites(
          tx,
          data.tenant_id,
          [
            {
              assessmentId: data.assessment_id,
              marksObtained: Number(data.marks_obtained),
              expectedMaxMarks: Number(data.max_marks),
            },
          ],
        );
        const lockedData = {
          ...data,
          max_marks: lockedMax.get(data.assessment_id) ?? data.max_marks,
        };
        const tombstone = await tx.grades.findFirst({
          where: {
            student_id: data.student_id,
            subject_id: data.subject_id,
            assessment_id: data.assessment_id,
            term_id: data.term_id,
            tenant_id: data.tenant_id,
            deleted_at: { not: null },
          },
          select: { id: true, withdrawn_at: true },
        });
        if (!tombstone) {
          const grade = await tx.grades.create({ data: lockedData });
          return { grade, action: 'CREATE' as const };
        }
        // A withdrawn grade returns only through an approved revision (the DB
        // trigger grades_withdrawal_lock enforces the same rule).
        if (tombstone.withdrawn_at) {
          throw new DomainException(
            ErrorCode.GRADE_LOCKED,
            `Grade ${tombstone.id} was withdrawn and cannot be restored by an upsert`,
            { gradeId: tombstone.id },
          );
        }
        const grade = await tx.grades.update({
          where: { id: tombstone.id, tenant_id: data.tenant_id },
          data: {
            ...lockedData,
            deleted_at: null,
            verified_by: null,
            verified_at: null,
            updated_at: new Date(),
          },
        });
        // A restored tombstone is an UPDATE of an existing row (INV-DATA-011).
        return { grade, action: 'UPDATE' as const };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * Persists the assessment's SERVER-AUTHORITATIVE max_marks, never the client
   * dto.max_marks — a forged smaller max corrupts the DB-generated percentage
   * (>100% / Decimal overflow). Falls back to dto.max_marks only for an ad-hoc
   * grade whose assessment has no max (null), matching the create path.
   */
  async upsert(dto: CreateGradeDto, userId: string) {
    // Resolve the server assessment maximum before persisting.
    const assessmentMax = await assertGradeMarksWithinAssessmentMax(
      this.prisma,
      dto.assessment_id,
      dto.tenant_id,
      dto.marks_obtained,
    );
    const serverMax = assessmentMax ?? dto.max_marks;
    // FR-016 (ADR-006): resolve the row's school leaf from the class the write
    // was authorized for, before the transaction opens.
    const organizationId = await resolveGradeRowOrganization(
      this.prisma,
      dto.tenant_id,
      dto.class_id,
    );
    const { grade, action } = await this.prisma.$transaction(
      (tx) => upsertOneGrade(tx, dto, userId, serverMax, organizationId),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return logGradeWrite(this.audit, userId, grade, action);
  }

  async bulkUpsert(dtos: CreateGradeDto[], userId: string) {
    if (dtos.length === 0) return [];
    // Resolve each assessment's SERVER max (and validate marks) so the persisted
    // divisor is authoritative regardless of the client dto.max_marks.
    const maxByAssessment = await resolveAssessmentMaxByAssessment(
      this.prisma,
      dtos,
    );
    // FR-016: one school-leaf lookup per distinct class section, from the class
    // the batch was authorized for (also the school whose scale letters a row).
    const organizationBySection = await resolveBulkGradeRowOrganizations(
      this.prisma,
      dtos[0].tenant_id,
      dtos.map((dto) => dto.class_id),
    );
    const rangesFor = await loadBatchGradeRanges(
      this.prisma,
      dtos,
      organizationBySection,
    );
    const now = new Date();
    // Filled inside the transaction (same tx as the upserts), read after commit.
    let actions: GradeWriteAction[] = [];
    const rows = await this.prisma.$transaction(
      async (tx) => {
        // Published-lock INSIDE the tx (Serializable): a concurrent publish
        // between the check and the upserts aborts+retries, never overwrites.
        await assertNoVerifiedGradeInBatch(tx, dtos, dtos[0].tenant_id);
        const lockedMaxByAssessment = await lockAssessmentsForGradeWrites(
          tx,
          dtos[0].tenant_id,
          dtos.map((dto) => ({
            assessmentId: dto.assessment_id,
            marksObtained: dto.marks_obtained,
            expectedMaxMarks: maxByAssessment.get(dto.assessment_id),
          })),
        );
        // Created-vs-updated is read in the same tx, before the upserts (INV-DATA-011).
        actions = await bulkWriteActions(tx, dtos);
        return Promise.all(
          dtos.map((dto) => {
            // SERVER-AUTHORITATIVE max for this assessment, never the client
            // dto.max_marks. Falls back to dto.max_marks only for an ad-hoc
            // assessment with no max (null), matching `upsert`.
            const locked = lockedMaxByAssessment.get(dto.assessment_id);
            const maxMarks =
              locked?.legacy ??
              maxByAssessment.get(dto.assessment_id) ??
              dto.max_marks;
            return upsertBulkGradeRow(tx, dto, {
              userId,
              now,
              maxMarks,
              maxMarksExact: locked?.exact ?? null,
              organizationId: organizationBySection.get(dto.class_id) ?? null,
              ranges: rangesFor(dto),
            });
          }),
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return logGradeWrites(
      this.audit,
      userId,
      rows.map((grade, i) => ({ grade, action: actions[i] })),
    );
  }
}
