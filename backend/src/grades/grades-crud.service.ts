import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { resolveCreateLetterGrade } from './grades-create-letter.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { scopeAndAuthorizeGradeWrites } from './grades-tenant-guard';
import { resolveGradeRowOrganization } from './grades-row-organization.helper';
import { assertGradeMarksWithinAssessmentMax } from './grades-marks-guard.helper';
import { buildGradeUpdateData } from './grades-update-data.helper';
import {
  findScopedGradeOrThrow,
  gradeWriteScopeWhere,
  publishScopedGrade,
  publishScopedGradesBulk,
  softDeleteScopedGrade,
} from './grades-scoped-write.helper';
import { logGradeMutation } from './grade-audit.helper';
import { updateGradeWithAssessmentLock } from './grade-update-locked.helper';
import {
  type GradeRange,
  calculateLetterGrade,
  loadGradeRanges,
} from './grades-scale.helper';

// Re-exported for backward compatibility with prior `GradeRange` import sites.
export type { GradeRange } from './grades-scale.helper';

@Injectable()
export class GradesCrudService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private upsertService: GradesUpsertService,
    private ownership: GradesOwnershipService,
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

    const { grade, action } = await this.upsertService.createOrRestore({
      tenant_id: createDto.tenant_id,
      // FR-016 (ADR-006): stamp the row with the school leaf of the class the
      // request was authorized for. Unresolvable legacy classes stay NULL.
      organization_id: await resolveGradeRowOrganization(
        this.prisma,
        createDto.tenant_id,
        createDto.class_id,
      ),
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

    // The action is the one the committed write performed: CREATE for a new
    // row, UPDATE for a restored tombstone (INV-DATA-011).
    logGradeMutation(
      this.auditService,
      createDto.tenant_id,
      userId,
      action,
      grade.id,
      {
        marksObtained: createDto.marks_obtained,
        letterGrade,
      },
    );
    return grade;
  }

  async update(
    id: string,
    tenantId: string,
    updateDto: UpdateGradeDto,
    userId?: string,
  ) {
    const scope = await gradeWriteScopeWhere(this.prisma, tenantId, userId);
    const grade = await findScopedGradeOrThrow(
      this.prisma,
      id,
      tenantId,
      scope,
    );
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
      organizationId: grade.organization_id,
      data,
    });
    logGradeMutation(this.auditService, tenantId, userId, 'UPDATE', id, {
      marksObtained: updateDto.marks_obtained,
      letterGrade: updateDto.letter_grade,
    });
    return findScopedGradeOrThrow(this.prisma, id, tenantId, scope);
  }

  async publish(id: string, tenantId: string, userId: string) {
    return publishScopedGrade(
      this.prisma,
      this.auditService,
      id,
      tenantId,
      userId,
    );
  }

  async publishBulk(ids: string[], tenantId: string, userId: string) {
    return publishScopedGradesBulk(
      this.prisma,
      this.auditService,
      ids,
      tenantId,
      userId,
    );
  }

  async remove(id: string, tenantId: string, userId?: string) {
    return softDeleteScopedGrade(
      this.prisma,
      this.auditService,
      id,
      tenantId,
      userId,
    );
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
