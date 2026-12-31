import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertDepartmentInScope,
  type DepartmentLeafScope,
} from '../department-scope.helper';
import { DepartmentsService } from '../departments.service';
import { withGovernedMembers } from './department-members-view.helper';
import { governedMemberships } from './department-membership.readers';

/**
 * feature-62 SR-004, SR-005: the department readers with the governed
 * memberships in force added to the existing rows. `DepartmentsModule` binds
 * this under `DepartmentsService`.
 */
@Injectable()
export class GovernedDepartmentsService extends DepartmentsService {
  constructor(private readonly records: PrismaService) {
    super(records);
  }

  override async findOne(id: string, scope: DepartmentLeafScope) {
    const department = await super.findOne(id, scope);
    return withGovernedMembers(this.records, department, scope);
  }

  override async getStats(id: string, scope: DepartmentLeafScope) {
    const stats = await super.getStats(id, scope);
    const governed = await governedMemberships(this.records, {
      tenantId: scope.tenantId,
      // Feature 30 FR-073: no sibling-school member is counted.
      schoolIds: scope.organizationIds,
      departmentId: id,
    });
    // Not counted again when the staff row already names this department.
    const added = governed.filter(
      (m) => m.staff.department?.toLowerCase() !== id.toLowerCase(),
    ).length;
    return { ...stats, staffCount: stats.staffCount + added };
  }

  override async remove(id: string, scope: DepartmentLeafScope) {
    await assertDepartmentInScope(this.records, id, scope);
    const governed = await governedMemberships(this.records, {
      tenantId: scope.tenantId,
      departmentId: id,
    });
    if (governed.length > 0) {
      throw new ConflictException(
        `Cannot delete department: ${governed.length} active governed ` +
          `staff membership(s) reference it. End them first, or set the ` +
          `department inactive instead of deleting it.`,
      );
    }
    return super.remove(id, scope);
  }
}
