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
import {
  assertDefinitionReadable,
  assignedDefinitionPairs,
  isSchoolWideReader,
  type AssessmentReadActor,
} from './assessment-read-actor.helper';
import { actorIdsByVersion } from './assessment-definition-actors.helper';
import type { AssessmentListQueryDto } from './dto/academic-structure.dto';

/**
 * Read paths for definitions (US-02.2). Every query predicates tenant and school. A definer
 * without school-wide read sees only definitions of the subject/cohort pairs assigned to them.
 */

export async function listDefinitions(
  prisma: PrismaService,
  query: AssessmentListQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  actor: AssessmentReadActor,
) {
  await assertSchoolInTenant(prisma, tenantId, query.organization_id, scope);
  const pairs = isSchoolWideReader(actor, query.organization_id)
    ? null
    : await assignedDefinitionPairs(
        prisma,
        tenantId,
        query.organization_id,
        actor.actorId,
      );
  if (pairs !== null && pairs.length === 0) {
    return {
      items: [],
      has_more: false,
      next_cursor: null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }
  const limit = query.limit ?? 25;
  const identities = await prisma.assessment_definitions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: query.organization_id,
      period_id: query.period_id,
      ...(pairs
        ? {
            OR: pairs.map((pair) => ({
              subject_id: pair.subject_id,
              cohort_id: pair.cohort_id,
            })),
          }
        : {}),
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
  const latest = [];
  for (const identity of page.items) {
    latest.push({
      identity,
      row: await latestDefinitionVersion(
        prisma,
        identity.id,
        tenantId,
        query.organization_id,
      ),
    });
  }
  const actors = await actorIdsByVersion(
    prisma,
    tenantId,
    query.organization_id,
    latest.map((entry) => entry.row.id),
  );
  const items = latest.map(({ identity, row }) =>
    toDefinitionVersionDto(identity, row, actors.get(row.id) ?? []),
  );
  return { ...page, items, pagination: 'LIVE_KEYSET' as const };
}

export async function listDefinitionVersions(
  prisma: PrismaService,
  id: string,
  query: { limit?: number; cursor?: string },
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  actor: AssessmentReadActor,
) {
  const identity = await findDefinitionIdentity(prisma, tenantId, id, scope);
  await assertDefinitionReadable(prisma, tenantId, identity, actor);
  const limit = query.limit ?? 25;
  const rows = await prisma.assessment_definition_versions.findMany({
    where: {
      definition_id: identity.id,
      tenant_id: tenantId,
      organization_id: identity.organization_id,
      ...(query.cursor ? { version: { gt: Number(query.cursor) } } : {}),
    },
    select: VERSION_SELECT,
    orderBy: { version: 'asc' },
    take: limit + 1,
  });
  const page = keysetPage(rows, limit, (row) => String(row.version));
  const actors = await actorIdsByVersion(
    prisma,
    tenantId,
    identity.organization_id,
    page.items.map((row) => row.id),
  );
  return {
    ...page,
    items: page.items.map((row) =>
      toDefinitionVersionDto(identity, row, actors.get(row.id) ?? []),
    ),
  };
}
