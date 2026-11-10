import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';

/** Feature label and the applied migration the versioned timetable depends on. */
export const TIMETABLE_VERSIONS_FEATURE = 'Timetable versions';
export const TIMETABLE_VERSIONS_MIGRATION =
  '20261110175601_timetable_versions_functions.sql';

export interface TimetablePolicyRow {
  id: string;
  version_no: number;
  allocation_model: string;
  collision_rule: string;
  margin_before_min: number;
  margin_after_min: number;
  notice_minutes: number;
  custody_minutes: number;
  accommodation_version: number;
  max_slots_per_version: number;
  max_slots_per_request: number;
  created_at: Date;
}

export const TIMETABLE_POLICY_SELECT = {
  id: true,
  version_no: true,
  allocation_model: true,
  collision_rule: true,
  margin_before_min: true,
  margin_after_min: true,
  notice_minutes: true,
  custody_minutes: true,
  accommodation_version: true,
  max_slots_per_version: true,
  max_slots_per_request: true,
  created_at: true,
} as const;

/** The latest policy version of the school, or null when none is configured. */
export function latestTimetablePolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<TimetablePolicyRow | null> {
  return prisma.timetable_policy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version_no: 'desc' },
    select: TIMETABLE_POLICY_SELECT,
  });
}

/** No default policy exists (LB-07): an operation that needs one refuses until configured. */
export async function requireTimetablePolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<TimetablePolicyRow> {
  const policy = await latestTimetablePolicy(prisma, tenantId, organizationId);
  if (!policy) {
    throw new DomainException(
      ErrorCode.TIMETABLE_POLICY_NOT_CONFIGURED,
      'No timetable policy is configured for this school',
    );
  }
  return policy;
}
