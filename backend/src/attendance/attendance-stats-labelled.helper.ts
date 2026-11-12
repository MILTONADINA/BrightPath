// BP-ATTENDANCE-PROJECTION-001 (FR-013, FR-014): the legacy register stats
// (attendance_records/attendance_entries) answer with the labelled projection.
// Legacy rows do not record the policy they were marked under, so the policy
// bound is the school's published policy in force for the read.
import { Prisma } from '@prisma/client';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';
import {
  countAttendanceEntries,
  projectAttendanceRate,
} from './attendance-projection-counts.helper';
import {
  labelAttendanceProjection,
  projectionDate,
  type LabelledAttendanceProjection,
} from './attendance-projection-labels.helper';
import { withPolicyBoundRead } from './attendance-projection-policy.helper';

type StatsReader = Pick<
  PrismaService,
  | '$transaction'
  | 'attendance_policy_versions'
  | 'tenants'
  | 'students'
  | 'classes'
>;

export interface LabelledEntryRead {
  tenantId: string;
  /** The single school whose policy binds the read; null when none resolves. */
  organizationId: string | null;
  where: Prisma.attendance_entriesWhereInput;
  from?: Date;
  to?: Date;
}

export async function labelledEntryProjection(
  prisma: StatsReader,
  read: LabelledEntryRead,
): Promise<LabelledAttendanceProjection> {
  const timezone = await resolveTenantTimezone(prisma, read.tenantId);
  const { policy, result: entries } = await withPolicyBoundRead(
    prisma,
    read.tenantId,
    read.organizationId,
    (tx) =>
      tx.attendance_entries.groupBy({
        by: ['status'],
        where: read.where,
        _count: { status: true },
      }),
  );
  return labelAttendanceProjection(
    projectAttendanceRate(countAttendanceEntries(entries)),
    {
      period: { from: projectionDate(read.from), to: projectionDate(read.to) },
      timezone,
      policy,
      policyScopeResolved: read.organizationId !== null,
    },
  );
}

/** The school of a learner in this tenant, or null (no policy can bind). */
export async function studentOrganizationId(
  prisma: Pick<PrismaService, 'students'>,
  tenantId: string,
  studentId: string,
): Promise<string | null> {
  const row = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
}

/** The school of a class in this tenant, or null (no policy can bind). */
export async function classOrganizationId(
  prisma: Pick<PrismaService, 'classes'>,
  tenantId: string,
  classId: string,
): Promise<string | null> {
  const row = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
}
