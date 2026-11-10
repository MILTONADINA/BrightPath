import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { attendanceSchoolScope } from './attendance-configured-session-read.helper';
import { pageOf, type CursorPage } from './attendance-page.helper';
import {
  AttendancePolicyView,
  POLICY_SELECT,
  PolicyRow,
  toPolicyView,
} from './attendance-policy.helper';
import { PoliciesQueryDto } from './dto/attendance-policy.dto';

/** One version in the caller tenant AND school, or null. */
export function findPolicyVersion(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  versionId: string,
): Promise<PolicyRow | null> {
  return prisma.attendance_policy_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: POLICY_SELECT,
  });
}

/** The caller school's published policy, or 409 when none is published (no default). */
export async function currentPolicy(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roleScope: ActorOrganizationScope,
): Promise<AttendancePolicyView> {
  const organizationId = await attendanceSchoolScope(
    prisma,
    actorId,
    tenantId,
    roleScope,
  );
  const row = await prisma.attendance_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    select: POLICY_SELECT,
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
      'No published attendance policy; the school must publish one',
    );
  }
  return toPolicyView(row);
}

/** Policy versions of the caller school, newest first, cursor-paginated. */
export async function listPolicies(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roleScope: ActorOrganizationScope,
  query: PoliciesQueryDto,
): Promise<CursorPage<AttendancePolicyView>> {
  const organizationId = await attendanceSchoolScope(
    prisma,
    actorId,
    tenantId,
    roleScope,
  );
  const limit = query.limit ?? 20;
  const rows = await prisma.attendance_policy_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      ...(query.before_version_no
        ? { version_no: { lt: query.before_version_no } }
        : {}),
    },
    select: POLICY_SELECT,
    orderBy: { version_no: 'desc' },
    take: limit + 1,
  });
  return pageOf(rows.map(toPolicyView), limit, (v) => String(v.version_no));
}
