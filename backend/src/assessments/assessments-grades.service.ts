import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { assertAssessmentHasNoGrades } from './assessment-delete-guard';
import { assertAssessmentRefsInTenant } from './assessment-tenant-guard';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from './assessment-ownership';

/**
 * AssessmentsGradesService — update/delete/status/grade methods split from AssessmentsService.
 */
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

    // Object-level auth: a plain teacher may only edit an assessment for a
    // class/subject they teach; privileged roles bypass.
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

    // R10-05: update() re-points client-supplied subject/class_section FKs with
    // no check — re-pointing at a foreign tenant's id would leak that tenant's
    // PII through the later include:{subjects,classes} join. Validate against the
    // already-trusted caller tenant before the write.
    await assertAssessmentRefsInTenant(this.prisma, tenantId, {
      subject_id: updateDto.subject_id,
      class_section_id: updateDto.class_section_id,
    });

    return this.prisma.assessments.update({
      where: { id },
      data: {
        name: updateDto.name,
        description: updateDto.description,
        type: updateDto.type,
        subject_id: updateDto.subject_id,
        class_section_id: updateDto.class_section_id,
        max_marks: updateDto.total_marks,
        weight: updateDto.weight,
        due_date: updateDto.due_date ? new Date(updateDto.due_date) : undefined,
        status: updateDto.status,
        updated_at: new Date(),
      },
    });
  }

  async updateStatus(
    id: string,
    tenantId: string,
    status: string,
    _userId: string,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!assessment)
      throw new NotFoundException(`Assessment with ID ${id} not found`);

    // Guard the state machine: a released assessment is terminal, and a draft
    // cannot jump straight to verified/released without being published first.
    const current = assessment.status ?? 'draft';
    if (current !== status) {
      const terminal = current === 'released';
      const skipsPublish =
        current === 'draft' && (status === 'verified' || status === 'released');
      if (terminal || skipsPublish) {
        throw new BadRequestException(
          `Invalid assessment status transition: ${current} → ${status}`,
        );
      }
    }

    const updateData: Prisma.assessmentsUpdateInput = {
      status,
      updated_at: new Date(),
    };
    if (status === 'verified' || status === 'released') {
      updateData.workflow_status = status;
    }

    return this.prisma.assessments.update({ where: { id }, data: updateData });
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

    // F-003: count ALL grades (incl. tombstoned) — the FK cascade would erase
    // soft-deleted grade history too, bypassing the BDB-3 soft-delete control.
    await assertAssessmentHasNoGrades(this.prisma, id, tenantId);

    return this.prisma.assessments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
