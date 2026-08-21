import { Injectable, Inject, forwardRef, Optional } from '@nestjs/common';
import { resolveCreateLetterGrade } from './grades-create-letter.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { scopeAndAuthorizeGradeWrites } from './grades-tenant-guard';
import { assertGradeMarksWithinAssessmentMax } from './grades-marks-guard.helper';
import { buildGradeUpdateData } from './grades-update-data.helper';
import { publishGradeCas, publishGradesBulkCas } from './grades-publish.helper';
import { logGradeMutation } from './grade-audit.helper';
import { assertGradeMutated } from './grade-lock.helper';
import { updateGradeWithAssessmentLock } from './grade-update-locked.helper';
import {
  type GradeRange,
  calculateLetterGrade,
  loadGradeRanges,
} from './grades-scale.helper';
import { EventsService } from '../events/events.service';

// Re-exported for backward compatibility with prior `GradeRange` import sites.
export type { GradeRange } from './grades-scale.helper';

@Injectable()
export class GradesCrudService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private upsertService: GradesUpsertService,
    private ownership: GradesOwnershipService,
    @Optional() private events?: EventsService,
  ) {}

  calculateLetterGrade(
    percentage: number,
    gradeRanges?: GradeRange[] | null,
  ): string {
    return calculateLetterGrade(percentage, gradeRanges);
  }

  async loadGradeRanges(tenantId: string): Promise<GradeRange[] | null> {
    return loadGradeRanges(this.prisma, tenantId);
  }

  async create(createDto: CreateGradeDto, userId: string, roles?: string[]) {
    // Tenant + student-ownership + object-level auth guard (403 before write).
    await scopeAndAuthorizeGradeWrites(
      this.prisma,
      this.ownership,
      [createDto],
      userId,
      roles,
    );
    const assessmentMax = await assertGradeMarksWithinAssessmentMax(
      this.prisma,
      createDto.assessment_id,
      createDto.tenant_id,
      createDto.marks_obtained,
    );
    const maxMarks = assessmentMax ?? createDto.max_marks ?? 100;
    const percentage =
      maxMarks > 0 ? (createDto.marks_obtained / maxMarks) * 100 : 0;
    const letterGrade = await resolveCreateLetterGrade(
      this,
      createDto,
      percentage,
    );

    const grade = await this.upsertService.createOrRestore({
      tenant_id: createDto.tenant_id,
      student_id: createDto.student_id,
      subject_id: createDto.subject_id,
      assessment_id: createDto.assessment_id,
      class_section_id: createDto.class_id,
      term_id: createDto.term_id,
      marks_obtained: createDto.marks_obtained,
      max_marks: maxMarks, // server divisor (not client) — DB percentage gen
      letter_grade: letterGrade,
      points: createDto.points,
      remarks: createDto.remarks,
      entered_by: userId,
      entered_at: new Date(),
    });

    logGradeMutation(
      this.auditService,
      createDto.tenant_id,
      userId,
      'CREATE',
      grade.id,
      {
        marksObtained: createDto.marks_obtained,
        letterGrade,
      },
    );
    return grade;
  }

  private async findGradeOrThrow(id: string, tenantId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: { deleted_at: null, id, tenant_id: tenantId },
    });
    if (!grade)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Grade with ID ${id} not found`,
        { gradeId: id },
      );
    return grade;
  }

  async update(
    id: string,
    tenantId: string,
    updateDto: UpdateGradeDto,
    userId?: string,
  ) {
    const grade = await this.findGradeOrThrow(id, tenantId);
    // Bounds marks by max, persists the SERVER divisor (R106), recomputes letter.
    const data = await buildGradeUpdateData(
      this.prisma,
      tenantId,
      grade,
      updateDto,
    );
    // Compare-and-set on verified_at: a concurrent publish between the read
    // above and this write must not be overwritten (GRADE_LOCKED, race-safe).
    await updateGradeWithAssessmentLock(this.prisma, {
      id,
      tenantId,
      assessmentId: grade.assessment_id,
      data,
    });
    logGradeMutation(this.auditService, tenantId, userId, 'UPDATE', id, {
      marksObtained: updateDto.marks_obtained,
      letterGrade: updateDto.letter_grade,
    });
    return this.findGradeOrThrow(id, tenantId);
  }

  async publish(id: string, tenantId: string, userId: string) {
    await this.findGradeOrThrow(id, tenantId); // 404 if absent/deleted
    await publishGradeCas(this.prisma, this.auditService, id, tenantId, userId);
    const grade = await this.findGradeOrThrow(id, tenantId);
    this.events?.emitGradePosted(tenantId, userId, {
      id: grade.id,
      studentId: grade.student_id,
    });
    return grade;
  }

  async publishBulk(ids: string[], tenantId: string, userId: string) {
    return publishGradesBulkCas(
      this.prisma,
      this.auditService,
      ids,
      tenantId,
      userId,
    );
  }

  async remove(id: string, tenantId: string, userId?: string) {
    await this.findGradeOrThrow(id, tenantId); // 404 if absent/already-deleted
    // Compare-and-set: verified_at:null in the WHERE so a concurrent publish
    // can't be raced past (a verified grade is immutable, delete included).
    const res = await this.prisma.grades.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null, verified_at: null },
      data: { deleted_at: new Date() },
    });
    assertGradeMutated(res.count, id, 'deleted');
    logGradeMutation(this.auditService, tenantId, userId, 'DELETE', id, {});
    return res;
  }

  async upsert(dto: CreateGradeDto, userId: string, roles?: string[]) {
    await scopeAndAuthorizeGradeWrites(
      this.prisma,
      this.ownership,
      [dto],
      userId,
      roles,
    );
    return this.upsertService.upsert(dto, userId);
  }
  async bulkUpsert(dtos: CreateGradeDto[], userId: string, roles?: string[]) {
    await scopeAndAuthorizeGradeWrites(
      this.prisma,
      this.ownership,
      dtos,
      userId,
      roles,
    );
    return this.upsertService.bulkUpsert(dtos, userId);
  }
}
