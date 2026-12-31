import { Injectable } from '@nestjs/common';
import { schoolsWhereCapabilityHeld } from '../../auth/role-grants/school-capability-holding.helper';
import type { SchoolRecordDrafters } from '../../departments/school-records/school-record.types';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 62 SR-002 (PROVISIONAL): a subject assignment is drafted under the
 * stored `department.manage` school grant. Publication still needs a
 * school-named approver who is neither the drafter nor the person assigned.
 */
@Injectable()
export class StoredSubjectAssignmentDrafters implements SchoolRecordDrafters {
  constructor(private readonly prisma: PrismaService) {}

  draftingSchools(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly string[]> {
    return schoolsWhereCapabilityHeld(
      tenantId,
      'department.manage',
      actorUserId,
      new Date(),
      this.prisma,
    );
  }
}
