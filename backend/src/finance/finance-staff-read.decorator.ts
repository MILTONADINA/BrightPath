import { applyDecorators } from '@nestjs/common';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';

/**
 * A staff read of stored finance records, admitted by the current finance
 * grant and never by a role label (feature 19 AC-SCREENS-J076-1). Pair it with
 * a literal `@UseGuards(SchoolCapabilityGuard)`, which the operation catalogue
 * reads.
 */
export const StaffStatementRead = () =>
  applyDecorators(SkipRoles(), SchoolCapability('BP-STATEMENT-VIEW-001'));
