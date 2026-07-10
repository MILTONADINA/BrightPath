import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { assertAssessmentHasNoGrades } from './assessment-delete-guard';
import { assertAssessmentRefsInTenant, resolveSectionToClass } from './assessment-tenant-guard';
import { assertMaxMarksNotBelowGrades } from './assessment-max-marks-guard';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from './assessment-ownership';
import { transitionAssessmentStatus } from './assessment-status-transition';

/** AssessmentsGradesService — update/delete/status/grade methods split from AssessmentsService. */
@Injectable()
export class AssessmentsGradesService {
  constructor(private prisma: PrismaService) {}

  async getStatistics(assessmentId: string, tenantId: string) {
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        assessment_id: assessmentId,
        tenant_id: tenantId,
      },
      select: { marks_obtained: true, max_marks: true },
      take: 500,
    });

    if (grades.length === 0) {
      return {
        count: 0,
        average: 0,
        failRate: 0,
        passRate: 0,
        highest: 0,
        lowest: 0,
      };
    }

    const marks = grades.map((g) => Number(g.marks_obtained));
    const total = marks.reduce((a, b) => a + b, 0);
    const average = total / grades.length;
    const max = Math.max(...marks);
    const min = Math.min(...marks);

    const passed = grades.filter(
      (g) =>
        (g.max_marks && g.max_marks > 0
          ? Number(g.marks_obtained) / g.max_marks
          : 0) >= 0.5,
    ).length;
    const passRate = (passed / grades.length) * 100;

    return {
      count: grades.length,
      average: Math.round(average * 100) / 100,
      passRate: Math.round(passRate),
      failRate: 100 - Math.round(passRate),
      highest: max,
      lowest: min,
    };
  }

  async findGrades(assessmentId: string, tenantId: string) {
    return this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        assessment_id: assessmentId,
        tenant_id: tenantId,
      },
      include: {
        students: {
          select: { admission_number: true, first_name: true, last_name: true },
        },
      },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async update(
    id: string,
    tenantId: string,
    updateDto: UpdateAssessmentDto,
    caller?: AssessmentCaller,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!assessment)
      throw new NotFoundException(`Assessment with ID ${id} not found`);

    // Object-level auth: a plain teacher may only edit an assessment for a class/subject they teach; privileged roles bypass.
    await assertCallerCanMutateAssessment(
      this.prisma,
      assessment,
      tenantId,
      caller,
    );

    if (assessment.status === 'released' || assessment.status === 'verified') {
      throw new BadRequestException(
        'Cannot update a released or verified assessment',
      );
    }

    // R10-05: validate client-supplied subject/class_section FKs against the caller tenant — a foreign id would leak that tenant's PII.
    await assertAssessmentRefsInTenant(this.prisma, tenantId, {
      subject_id: updateDto.subject_id,
      class_section_id: updateDto.class_section_id,
      term_id: updateDto.term_id,
    });

    // Refuse to lower max_marks below an already-recorded grade.
    await assertMaxMarksNotBelowGrades(
      this.prisma,
      id,
      tenantId,
      assessment.max_marks,
      updateDto.total_marks,
    );

    // Status is a role-gated approval-chain field — route any change through the state machine (rejects draft->verified/released) so a teacher can't self-release a draft via this path.
    if (updateDto.status && updateDto.status !== assessment.status)
      await transitionAssessmentStatus(
        this.prisma,
        id,
        tenantId,
        updateDto.status,
        caller,
      );

    // assessments.class_section_id FKs to classes.id but the portal submits a class_sections.id — resolve section→parent-class (as create() does) or the raw id causes a P2003 FK violation (409) on edit.
    const class_section_id = await resolveSectionToClass(
      this.prisma,
      updateDto.class_section_id,
      tenantId,
    );
    return this.prisma.assessments.update({
      where: { id },
      data: {
        name: updateDto.name,
        description: updateDto.description,
        type: updateDto.type,
        subject_id: updateDto.subject_id,
        class_section_id,
        term_id: updateDto.term_id, // was omitted → term edit silently dropped
        max_marks: updateDto.total_marks,
        weight: updateDto.weight,
        due_date: updateDto.due_date ? new Date(updateDto.due_date) : undefined,
        updated_at: new Date(),
      },
    });
  }

  updateStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    // Atomic compare-and-set + object-level auth — see transitionAssessmentStatus.
    return transitionAssessmentStatus(
      this.prisma,
      id,
      tenantId,
      status,
      caller,
    );
  }

  async delete(id: string, tenantId: string, caller?: AssessmentCaller) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!assessment)
      throw new NotFoundException(`Assessment with ID ${id} not found`);

    // Object-level auth: a plain teacher may only delete an assessment for a
    // class/subject they teach; privileged roles bypass.
    await assertCallerCanMutateAssessment(
      this.prisma,
      assessment,
      tenantId,
      caller,
    );

    // F-003: count ALL grades (incl. tombstoned) — the FK cascade would erase soft-deleted grade history too, bypassing the BDB-3 soft-delete control.
    await assertAssessmentHasNoGrades(this.prisma, id, tenantId);

    return this.prisma.assessments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
