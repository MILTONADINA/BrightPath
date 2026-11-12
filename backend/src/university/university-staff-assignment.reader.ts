import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-62 FR-010 / FR-018: a valid staff-to-leaf assignment is the
 * only way a staff member operates in a school leaf. The table
 * `staff_leaf_assignments` is created by group g2 (staff assignments). This
 * reader is the single place appointments and office rechecks consult it.
 *
 * Fail closed: an absent table (42P01), an absent column, an expired or revoked
 * assignment, or any read error answers `null`, which every caller treats as
 * "no valid assignment" and denies.
 *
 * Columns (g2 migration 20261112072212_62_institution_model_records.sql):
 *   id, tenant_id, organization_id, staff_user_id, operation_id,
 *   effective_from, effective_to, revoked_at. g2 keys an assignment by the
 *   staff member's USER id, so the staff row is joined on the same tenant and
 *   leaf. Any current, unrevoked assignment of that person to this leaf counts
 *   as "a valid staff-to-leaf assignment" for an office fact (FR-018); it never
 *   widens the operation the assignment itself permits (FR-010).
 */

export const STAFF_LEAF_ASSIGNMENTS = Symbol('STAFF_LEAF_ASSIGNMENTS');

export interface StaffLeafAssignment {
  id: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

export interface StaffLeafAssignmentReader {
  currentAssignment(
    tenantId: string,
    organizationId: string,
    staffId: string,
    at: Date,
    assignmentId?: string,
  ): Promise<StaffLeafAssignment | null>;
}

type AssignmentRow = {
  id: string;
  effective_from: Date;
  effective_to: Date | null;
};

@Injectable()
export class PrismaStaffLeafAssignmentReader implements StaffLeafAssignmentReader {
  private readonly logger = new Logger('StaffLeafAssignmentReader');

  constructor(private readonly prisma: PrismaService) {}

  async currentAssignment(
    tenantId: string,
    organizationId: string,
    staffId: string,
    at: Date,
    assignmentId?: string,
  ): Promise<StaffLeafAssignment | null> {
    try {
      const rows = await this.prisma.$queryRaw<AssignmentRow[]>(Prisma.sql`
        SELECT a.id, a.effective_from, a.effective_to
          FROM public.staff_leaf_assignments a
          JOIN public.staff s
            ON s.user_id = a.staff_user_id
           AND s.tenant_id = a.tenant_id
           AND s.organization_id = a.organization_id
           AND s.deleted_at IS NULL
         WHERE a.tenant_id = ${tenantId}::uuid
           AND a.organization_id = ${organizationId}::uuid
           AND s.id = ${staffId}::uuid
           AND a.revoked_at IS NULL
           AND a.effective_from <= ${at}
           AND (a.effective_to IS NULL OR a.effective_to > ${at})
           ${assignmentId ? Prisma.sql`AND a.id = ${assignmentId}::uuid` : Prisma.empty}
         ORDER BY a.effective_from DESC
         LIMIT 1`);
      const row = rows[0];
      if (!row) return null;
      return {
        id: row.id,
        effectiveFrom: row.effective_from,
        effectiveTo: row.effective_to,
      };
    } catch {
      this.logger.warn(
        JSON.stringify({ event: 'staff_assignment_unavailable' }),
      );
      return null;
    }
  }
}
