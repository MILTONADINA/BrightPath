import { NotFoundException } from '@nestjs/common';
import type { AssessmentCaller } from '../assessments/assessment-ownership';
import { assertCallerCanMutateAssessment } from '../assessments/assessment-ownership';
import { deleteAssessmentWithoutGrades } from '../assessments/assessment-delete-guard';
import {
  dedupeOrCreateAssessment,
  resolveAssessmentOrganization,
  resolveSectionToClass,
} from '../assessments/assessment-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { assertTeacherAssessmentRefsInTenant } from './teacher-assessment-tenant-guard';

export interface TeacherAssessmentCreateInput {
  title: string;
  type: string;
  class_id: string;
  subject_id: string;
  date?: string;
  max_marks?: number;
  tenant_id: string;
  term_id?: string;
}

export async function createTeacherAssessment(
  prisma: PrismaService,
  data: TeacherAssessmentCreateInput,
  caller?: AssessmentCaller,
) {
  await assertTeacherAssessmentRefsInTenant(prisma, data.tenant_id, {
    subject_id: data.subject_id,
    class_section_id: data.class_id,
    term_id: data.term_id,
  });
  await assertCallerCanMutateAssessment(
    prisma,
    { class_section_id: data.class_id, subject_id: data.subject_id },
    data.tenant_id,
    caller,
  );
  const classSectionId = await resolveSectionToClass(
    prisma,
    data.class_id,
    data.tenant_id,
  );
  return dedupeOrCreateAssessment(
    prisma,
    data.tenant_id,
    classSectionId,
    {
      name: data.title,
      type: data.type,
      subject_id: data.subject_id,
      due_date: data.date,
      max_marks: data.max_marks,
      term_id: data.term_id,
    },
    undefined,
    await resolveAssessmentOrganization(prisma, data.tenant_id, classSectionId),
  );
}

export async function deleteTeacherAssessment(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  caller?: AssessmentCaller,
) {
  const assessment = await prisma.assessments.findFirst({
    where: { id: assessmentId, tenant_id: tenantId },
    select: { class_section_id: true, subject_id: true },
  });
  if (!assessment) throw new NotFoundException('Assessment not found');
  await assertCallerCanMutateAssessment(prisma, assessment, tenantId, caller);
  return deleteAssessmentWithoutGrades(
    prisma,
    assessmentId,
    tenantId,
    () => new NotFoundException('Assessment not found'),
    {
      class_section_id: assessment.class_section_id,
      subject_id: assessment.subject_id,
    },
  );
}
