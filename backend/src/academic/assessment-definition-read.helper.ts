import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  keysetPage,
  toDefinitionVersionDto,
} from './academic-structure.helper';
import {
  assertSchoolInTenant,
  findDefinitionIdentity,
  latestDefinitionVersion,
  VERSION_SELECT,
} from './assessment-definition-persistence.helper';
import type { AssessmentListQueryDto } from './dto/academic-structure.dto';

/** Read paths for definitions (US-02.2). Every query predicates tenant and school. */

export async function listDefinitions(
  prisma: PrismaService,
  query: AssessmentListQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  await assertSchoolInTenant(prisma, tenantId, query.organization_id, scope);
  const limit = query.limit ?? 25;
  const identities = await prisma.assessment_definitions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: query.organization_id,
      period_id: query.period_id,
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: {
      id: true,
      organization_id: true,
      period_id: true,
      subject_id: true,
      cohort_id: true,
      component_key: true,
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = keysetPage(identities, limit, (row) => row.id);
  const items = [];
  for (const identity of page.items) {
    items.push(
      toDefinitionVersionDto(
        identity,
        await latestDefinitionVersion(prisma, identity.id),
      ),
    );
  }
  return { ...page, items };
}

export async function listDefinitionVersions(
  prisma: PrismaService,
  id: string,
  query: { limit?: number; cursor?: string },
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  const identity = await findDefinitionIdentity(prisma, tenantId, id, scope);
  const limit = query.limit ?? 25;
  const rows = await prisma.assessment_definition_versions.findMany({
    where: {
      definition_id: identity.id,
      tenant_id: tenantId,
      ...(query.cursor ? { version: { gt: Number(query.cursor) } } : {}),
    },
    select: VERSION_SELECT,
    orderBy: { version: 'asc' },
    take: limit + 1,
  });
  const page = keysetPage(rows, limit, (row) => String(row.version));
  return {
    ...page,
    items: page.items.map((row) => toDefinitionVersionDto(identity, row)),
  };
}
