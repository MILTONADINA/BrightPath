import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import {
  approvalDeleteGuard,
  deleteAssessmentWithoutGrades,
} from './assessment-delete-guard';
import { authorizeAssessmentUpdate } from './assessment-tenant-guard';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from './assessment-ownership';
import { transitionAssessmentStatus } from './assessment-status-transition';
import { resolveUpdateStatusPatch } from './assessment-status-patch.helper';
import { updateAssessmentWithGradeFloor } from './assessment-grade-floor-update.helper';
import {
  AssessmentReadCaller,
  findReadableGrades,
  getReadableStatistics,
} from './assessment-read.helper';
import { resolveAssessmentUpdateDates } from './assessment-update-dates.helper';

/** AssessmentsGradesService — update/delete/status/grade methods split from AssessmentsService. */
@Injectable()
export class AssessmentsGradesService {
  constructor(private prisma: PrismaService) {}

  async getStatistics(
    assessmentId: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return getReadableStatistics(this.prisma, assessmentId, tenantId, caller);
  }

  async findGrades(
    assessmentId: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
    limit?: number,
    after?: string,
  ) {
    return findReadableGrades(
      this.prisma,
      assessmentId,
      tenantId,
      caller,
      limit,
      after,
    );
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
    const effectiveRoles = await assertCallerCanMutateAssessment(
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

    const { classSectionId } = await authorizeAssessmentUpdate(
      this.prisma,
      tenantId,
      assessment,
      {
        subject_id: updateDto.subject_id,
        class_section_id: updateDto.class_section_id,
        term_id: updateDto.term_id,
        course_id: updateDto.course_id,
      },
      caller,
    );
    const { dueDate, assessmentDate } = await resolveAssessmentUpdateDates(
      this.prisma,
      tenantId,
      updateDto,
    );

    // Status is a role-gated approval-chain field, validated against the graph
    // before any write. It is written in the SAME compare-and-set as the field
    // edits below, so a rejected field edit leaves the status unchanged (INV-AUTHZ-023).
    const statusPatch = await resolveUpdateStatusPatch(this.prisma, {
      id,
      tenantId,
      currentStatus: assessment.status,
      status: updateDto.status,
      caller,
      effectiveRoles,
    });

    // assessments.class_section_id FKs to classes.id but the portal submits a class_sections.id — resolve section→parent-class (as create() does) or the raw id causes a P2003 FK violation (409) on edit.
    return updateAssessmentWithGradeFloor(
      this.prisma,
      id,
      tenantId,
      assessment.max_marks,
      updateDto.total_marks,
      {
        name: updateDto.name,
        description: updateDto.description,
        type: updateDto.type,
        subject_id: updateDto.subject_id,
        course_id: updateDto.course_id,
        class_section_id: classSectionId,
        term_id: updateDto.term_id, // was omitted → term edit silently dropped
        max_marks: updateDto.total_marks,
        passing_marks: updateDto.passing_marks,
        weight: updateDto.weight,
        due_date: dueDate,
        date: assessmentDate,
        updated_at: new Date(),
        ...statusPatch,
      },
      // Pin the write to the pair authorization actually inspected.
      {
        class_section_id: assessment.class_section_id,
        subject_id: assessment.subject_id,
      },
      {
        name: updateDto.name,
        subject_id: updateDto.subject_id,
        class_section_id:
          updateDto.class_section_id === undefined ? undefined : classSectionId,
        term_id: updateDto.term_id,
      },
      statusPatch ? assessment.status : undefined,
    );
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

    // Object-level auth: a plain teacher may only delete an assessment for a class/subject they teach; privileged roles bypass.
    const effectiveRoles = await assertCallerCanMutateAssessment(
      this.prisma,
      assessment,
      tenantId,
      caller,
    );
    const protectedStatuses = approvalDeleteGuard(
      assessment.status,
      caller,
      effectiveRoles,
    );

    return deleteAssessmentWithoutGrades(
      this.prisma,
      id,
      tenantId,
      () => new NotFoundException(`Assessment with ID ${id} not found`),
      {
        class_section_id: assessment.class_section_id,
        subject_id: assessment.subject_id,
      },
      protectedStatuses,
    );
  }
}
