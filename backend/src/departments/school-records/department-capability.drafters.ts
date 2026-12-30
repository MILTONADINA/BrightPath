import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  DEPARTMENT_CAPABILITY_GRANTS,
  leavesGranting,
  type DepartmentCapabilityGrantSource,
} from '../department-capability.guard';
import type { SchoolRecordDrafters } from './school-record.types';

/**
 * SR-002: a department membership is drafted under the module's existing
 * `department.manage` capability at that school. No grant source is bound
 * today, so every draft is refused.
 */
@Injectable()
export class DepartmentCapabilityDrafters implements SchoolRecordDrafters {
  constructor(
    @Optional()
    @Inject(DEPARTMENT_CAPABILITY_GRANTS)
    private readonly grants?: DepartmentCapabilityGrantSource,
  ) {}

  async draftingSchools(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly string[]> {
    if (!this.grants) return [];
    return leavesGranting(
      await this.grants.grantsFor(tenantId, actorUserId),
      'department.manage',
    );
  }
}
