import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertGradeMarksWithinAssessmentMax,
  resolveAssessmentMaxByAssessment,
} from './grades-marks-guard.helper';

@Injectable()
export class GradesUpsertService {
  constructor(private prisma: PrismaService) {}

  /**
   * BDB-3 (soft delete): a soft-deleted grade still occupies the unique
   * (student, subject, assessment, term) slot, so a plain create would hit
   * P2002. Restore + overwrite the tombstone instead; otherwise create.
   */
  async createOrRestore(data: Prisma.gradesUncheckedCreateInput) {
    return this.prisma.$transaction(
      async (tx) => {
        const tombstone = await tx.grades.findFirst({
          where: {
            student_id: data.student_id,
            subject_id: data.subject_id,
            assessment_id: data.assessment_id,
            term_id: data.term_id,
            tenant_id: data.tenant_id,
            deleted_at: { not: null },
          },
          select: { id: true },
        });
        if (!tombstone) return tx.grades.create({ data });
        return tx.grades.update({
          where: { id: tombstone.id },
          data: {
            ...data,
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
    // Resolve the assessment's SERVER max (and validate marks <= it) here, so
    // the persisted divisor is authoritative regardless of dto.max_marks.
    const assessmentMax = await assertGradeMarksWithinAssessmentMax(
      this.prisma,
      dto.assessment_id,
      dto.tenant_id,
      dto.marks_obtained,
    );
    const serverMax = assessmentMax ?? dto.max_marks;
    return this.prisma.$transaction(
      async (tx) => {
        // Dedup lookup intentionally does NOT filter deleted_at: a soft-deleted
        // row still holds the unique slot (see createOrRestore), so the upsert
        // must find the tombstone and resurrect it via deleted_at: null below.
        const existing = await tx.grades.findFirst({
          where: {
            student_id: dto.student_id,
            assessment_id: dto.assessment_id,
            tenant_id: dto.tenant_id,
          },
        });
        if (existing) {
          // Published-lock (mirrors grades-crud): a verified LIVE grade is
          // immutable here too; a soft-deleted tombstone stays resurrectable.
          if (existing.verified_at && !existing.deleted_at)
            throw new DomainException(
              ErrorCode.GRADE_LOCKED,
              `Grade ${existing.id} is verified and cannot be modified`,
              { gradeId: existing.id },
            );
          return tx.grades.update({
            where: { id: existing.id },
            data: {
              marks_obtained: dto.marks_obtained,
              max_marks: serverMax,
              letter_grade: dto.letter_grade,
              remarks: dto.remarks,
              updated_at: new Date(),
              entered_by: userId,
              deleted_at: null,
            },
          });
        } else {
          return tx.grades.create({
            data: {
              tenant_id: dto.tenant_id,
              student_id: dto.student_id,
              subject_id: dto.subject_id,
              assessment_id: dto.assessment_id,
              class_section_id: dto.class_id,
              term_id: dto.term_id,
              marks_obtained: dto.marks_obtained,
              max_marks: serverMax,
              letter_grade: dto.letter_grade,
              points: dto.points,
              remarks: dto.remarks,
              entered_by: userId,
              entered_at: new Date(),
            },
          });
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async bulkUpsert(dtos: CreateGradeDto[], userId: string) {
    if (dtos.length === 0) return [];
    // Published-lock: prisma.upsert can't guard verified_at inline — reject the
    // batch if ANY target key is an already-verified LIVE grade.
    const locked = await this.prisma.grades.findFirst({
      where: {
        deleted_at: null,
        verified_at: { not: null },
        OR: dtos.map((dto) => ({
          student_id: dto.student_id,
          subject_id: dto.subject_id,
          assessment_id: dto.assessment_id,
          term_id: dto.term_id,
        })),
      },
      select: { id: true },
    });
    if (locked)
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `A verified grade in the batch cannot be modified`,
        { gradeId: locked.id },
      );
    // Resolve each assessment's SERVER max (and validate marks) so the persisted
    // divisor is authoritative regardless of the client dto.max_marks.
    const maxByAssessment = await resolveAssessmentMaxByAssessment(
      this.prisma,
      dtos,
    );
    const now = new Date();
    return this.prisma.$transaction(
      dtos.map((dto) => {
        // SERVER-AUTHORITATIVE max for this assessment, never the client
        // dto.max_marks. Falls back to dto.max_marks only for an ad-hoc
        // assessment with no max (null), matching `upsert`.
        const maxMarks =
          maxByAssessment.get(dto.assessment_id) ?? dto.max_marks;
        return this.prisma.grades.upsert({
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
  }
}
