import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  academicNotFound,
  assertSchoolInScope,
  keysetPage,
  toPolicyVersionDto,
} from './academic-structure.helper';
import { POLICY_SELECT } from './assessment-policy-persistence.helper';
import type {
  AssessmentPolicyListQueryDto,
  AssessmentPolicyVersionDto,
} from './dto/academic-structure.dto';

/** Read paths for policy versions. Every query predicates tenant and school (service_role bypasses RLS). */

export async function listPolicyVersions(
  prisma: PrismaService,
  query: AssessmentPolicyListQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  await assertSchoolExists(prisma, query.organization_id, tenantId, scope);
  const limit = query.limit ?? 25;
  const rows = await prisma.assessment_policy_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: query.organization_id,
      ...(query.cursor ? { version: { lt: Number(query.cursor) } } : {}),
    },
    select: POLICY_SELECT,
    orderBy: { version: 'desc' },
    take: limit + 1,
  });
  const page = keysetPage(rows, limit, (row) => String(row.version));
  return { ...page, items: page.items.map((row) => toPolicyVersionDto(row)) };
}

export async function findPolicyVersion(
  prisma: PrismaService,
  id: string,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Promise<AssessmentPolicyVersionDto> {
  const row = await prisma.assessment_policy_versions.findFirst({
    where: { id, tenant_id: tenantId },
    select: POLICY_SELECT,
  });
  if (!row) throw academicNotFound();
  assertSchoolInScope(scope, row.organization_id);
  return toPolicyVersionDto(row);
}

async function assertSchoolExists(
  prisma: PrismaService,
  organizationId: string,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<void> {
  const school = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw academicNotFound();
  assertSchoolInScope(scope, organizationId);
}
