import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { Prisma } from '@prisma/client';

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

  async upsert(dto: CreateGradeDto, userId: string) {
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
          return tx.grades.update({
            where: { id: existing.id },
            data: {
              marks_obtained: dto.marks_obtained,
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
              max_marks: dto.max_marks,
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
    const now = new Date();
    return this.prisma.$transaction(
      dtos.map((dto) =>
        this.prisma.grades.upsert({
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
            max_marks: dto.max_marks,
            letter_grade: dto.letter_grade,
            points: dto.points,
            remarks: dto.remarks,
            entered_by: userId,
            entered_at: now,
          },
          update: {
            marks_obtained: dto.marks_obtained,
            letter_grade: dto.letter_grade,
            remarks: dto.remarks,
            updated_at: now,
            entered_by: userId,
            // BDB-3: resurrect a soft-deleted row occupying the unique slot.
            deleted_at: null,
          },
        }),
      ),
    );
  }
}
