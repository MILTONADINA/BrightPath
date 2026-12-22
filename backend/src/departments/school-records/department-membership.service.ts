import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DepartmentCapabilityDrafters } from './department-capability.drafters';
import type { DepartmentMembershipDraftDto } from './department-membership.dto';
import { SchoolRecordLifecycle } from './school-record.lifecycle';
import {
  SCHOOL_RECORD_APPROVERS,
  refuse,
  type SchoolRecordApprovers,
  type SchoolRecordDrafters,
  type SchoolRecordRules,
} from './school-record.types';

export const DEPARTMENT_MEMBERSHIP_RULES: SchoolRecordRules<DepartmentMembershipDraftDto> =
  {
    family: 'staff_department',
    key: (input) => `${input.staff_id}:${input.department_id}`,
    async existingRow(prisma, scope, input) {
      const row = await prisma.staff_departments.findFirst({
        where: {
          tenant_id: scope.tenantId,
          staff_id: input.staff_id,
          department_id: input.department_id,
        },
        select: { id: true },
      });
      return row !== null;
    },
    async check(prisma, scope, input) {
      const [staff, department] = await Promise.all([
        prisma.staff.findFirst({
          where: {
            id: input.staff_id,
            tenant_id: scope.tenantId,
            organization_id: scope.schoolId,
            deleted_at: null,
          },
          select: { user_id: true },
        }),
        prisma.departments.findFirst({
          where: {
            id: input.department_id,
            tenant_id: scope.tenantId,
            organization_id: scope.schoolId,
          },
          select: { id: true },
        }),
      ]);
      if (!staff || !department) throw refuse('NOT_FOUND');
      return {
        subjectUserId: staff.user_id,
        payload: {
          staff_id: input.staff_id,
          department_id: input.department_id,
          is_primary: input.is_primary ?? false,
          role_in_dept: input.role_in_dept ?? null,
        },
      };
    },
  };

/** feature-62 SR-001..SR-007: department membership, J096. */
@Injectable()
export class DepartmentMembershipService extends SchoolRecordLifecycle<DepartmentMembershipDraftDto> {
  constructor(
    prisma: PrismaService,
    @Inject(SCHOOL_RECORD_APPROVERS) approvers: SchoolRecordApprovers,
    @Inject(DepartmentCapabilityDrafters) drafters: SchoolRecordDrafters,
  ) {
    super(prisma, approvers, drafters, DEPARTMENT_MEMBERSHIP_RULES);
  }
}
