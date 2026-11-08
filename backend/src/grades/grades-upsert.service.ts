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
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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
        if (!tombstone) return tx.grades.create({ data: lockedData });
        // A withdrawn grade returns only through an approved revision (the DB
        // trigger grades_withdrawal_lock enforces the same rule).
        if (tombstone.withdrawn_at) {
          throw new DomainException(
            ErrorCode.GRADE_LOCKED,
            `Grade ${tombstone.id} was withdrawn and cannot be restored by an upsert`,
            { gradeId: tombstone.id },
          );
        }
        return tx.grades.update({
          where: { id: tombstone.id },
          data: {
            ...lockedData,
            deleted_at: null,
            verified_by: null,
            verified_at: null,
            updated_at: new Date(),
          },
        });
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
    const row = await this.prisma.$transaction(
      (tx) => upsertOneGrade(tx, dto, userId, serverMax),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return logGradeWrite(this.audit, userId, row);
  }

  async bulkUpsert(dtos: CreateGradeDto[], userId: string) {
    if (dtos.length === 0) return [];
    // Resolve each assessment's SERVER max (and validate marks) so the persisted
    // divisor is authoritative regardless of the client dto.max_marks.
    const maxByAssessment = await resolveAssessmentMaxByAssessment(
      this.prisma,
      dtos,
    );
    const now = new Date();
    const rows = await this.prisma.$transaction(
      async (tx) => {
        // Published-lock INSIDE the tx (Serializable): a concurrent publish
        // between the check and the upserts aborts+retries, never overwrites.
        await assertNoVerifiedGradeInBatch(tx, dtos, dtos[0].tenant_id);
        const lockedMaxByAssessment = await assertAssessmentsAcceptGradeWrites(
          tx,
          dtos[0].tenant_id,
          dtos.map((dto) => ({
            assessmentId: dto.assessment_id,
            marksObtained: dto.marks_obtained,
            expectedMaxMarks: maxByAssessment.get(dto.assessment_id),
          })),
        );
        return Promise.all(
          dtos.map((dto) => {
            // SERVER-AUTHORITATIVE max for this assessment, never the client
            // dto.max_marks. Falls back to dto.max_marks only for an ad-hoc
            // assessment with no max (null), matching `upsert`.
            const maxMarks =
              lockedMaxByAssessment.get(dto.assessment_id) ??
              maxByAssessment.get(dto.assessment_id) ??
              dto.max_marks;
            return tx.grades.upsert({
              where: {
                student_id_subject_id_assessment_id_term_id: {
                  student_id: dto.student_id,
                  subject_id: dto.subject_id,
                  assessment_id: dto.assessment_id,
                  term_id: dto.term_id,
                },
              },
              create: {
                tenant_id: dto.tenant_id,
                student_id: dto.student_id,
                subject_id: dto.subject_id,
                assessment_id: dto.assessment_id,
                class_section_id: dto.class_id,
                term_id: dto.term_id,
                marks_obtained: dto.marks_obtained,
                max_marks: maxMarks,
                letter_grade: dto.letter_grade,
                points: dto.points,
                remarks: dto.remarks,
                entered_by: userId,
                entered_at: now,
              },
              update: {
                marks_obtained: dto.marks_obtained,
                max_marks: maxMarks,
                letter_grade: dto.letter_grade,
                remarks: dto.remarks,
                updated_at: now,
                entered_by: userId,
                // BDB-3: resurrect a soft-deleted row occupying the unique slot.
                deleted_at: null,
              },
            });
          }),
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return logGradeWrites(this.audit, userId, rows);
  }
}
