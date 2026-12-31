import { Inject, Injectable } from '@nestjs/common';
import { SchoolRecordLifecycle } from '../../departments/school-records/school-record.lifecycle';
import {
  SCHOOL_RECORD_APPROVERS,
  refuse,
  type SchoolRecordApprovers,
  type SchoolRecordDrafters,
  type SchoolRecordRules,
  type InSchool,
} from '../../departments/school-records/school-record.types';
import { PrismaService } from '../../prisma/prisma.service';
import type { SubjectAssignmentDraftDto } from './subject-assignment.dto';
import { assignmentKey } from './subject-assignment.readers';

export const SUBJECT_ASSIGNMENT_DRAFTERS = 'SUBJECT_ASSIGNMENT_DRAFTERS';

export const SUBJECT_ASSIGNMENT_RULES: SchoolRecordRules<
  InSchool<SubjectAssignmentDraftDto>
> = {
  family: 'staff_subject_assignment',
  key: assignmentKey,
  async existingRow(prisma, scope, input) {
    const row = await prisma.staff_subject_assignments.findFirst({
      where: {
        tenant_id: scope.tenantId,
        staff_id: input.staff_id,
        subject_id: input.subject_id,
        class_id: input.class_id ?? null,
        academic_year_id: input.academic_year_id ?? null,
      },
      select: { id: true },
    });
    return row !== null;
  },
  async check(prisma, scope, input) {
    const inTenant = { tenant_id: scope.tenantId };
    const inSchool = { ...inTenant, organization_id: scope.schoolId };
    const [staff, subject, schoolClass, year] = await Promise.all([
      prisma.staff.findFirst({
        where: { ...inSchool, id: input.staff_id, deleted_at: null },
        select: { user_id: true },
      }),
      // Academic years are tenant data. A subject is too, unless a school's
      // own subject version wrote it (SR-015).
      prisma.subjects.findFirst({
        where: { ...inTenant, id: input.subject_id },
        select: { id: true, source_organization_id: true },
      }),
      input.class_id
        ? prisma.classes.findFirst({
            where: { ...inSchool, id: input.class_id },
            select: { id: true },
          })
        : true,
      input.academic_year_id
        ? prisma.academic_years.findFirst({
            where: { ...inTenant, id: input.academic_year_id },
            select: { id: true },
          })
        : true,
    ]);
    const elsewhere =
      subject?.source_organization_id &&
      subject.source_organization_id !== scope.schoolId;
    if (!staff || !subject || elsewhere || !schoolClass || !year)
      throw refuse('NOT_FOUND');
    return {
      subjectUserId: staff.user_id,
      fields: {
        staff_id: input.staff_id,
        subject_id: input.subject_id,
        class_id: input.class_id ?? null,
        academic_year_id: input.academic_year_id ?? null,
        is_primary: input.is_primary ?? true,
      },
    };
  },
};

/** feature-62 SR-001..SR-007: staff subject assignment, J107. */
@Injectable()
export class SubjectAssignmentService extends SchoolRecordLifecycle<
  InSchool<SubjectAssignmentDraftDto>
> {
  constructor(
    prisma: PrismaService,
    @Inject(SCHOOL_RECORD_APPROVERS) approvers: SchoolRecordApprovers,
    @Inject(SUBJECT_ASSIGNMENT_DRAFTERS) drafters: SchoolRecordDrafters,
  ) {
    super(prisma, approvers, drafters, SUBJECT_ASSIGNMENT_RULES);
  }
}
