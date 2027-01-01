import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

type ScopeReader = Pick<PrismaService, '$queryRaw' | 'profiles'>;

function safeScope(scope?: ActorOrganizationScope): ActorOrganizationScope {
  return scope ?? { tenantWide: false, organizationIds: [] };
}

function principalScopeSql(scope: ActorOrganizationScope, alias: string) {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  if (alias === 'reporter') {
    return Prisma.sql`AND reporter.organization_id IN (${Prisma.join(scope.organizationIds)})`;
  }
  return Prisma.sql`AND officer.organization_id IN (${Prisma.join(scope.organizationIds)})`;
}

/**
 * The school recorded on the incident, never the reporter's current one, which a
 * transfer moves. A row with no school matches no school-scoped reader.
 */
function incidentSchoolSql(scope: ActorOrganizationScope) {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const schools = scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`);
  return Prisma.sql`AND incident.organization_id IN (${Prisma.join(schools)})`;
}

export async function assertSecurityPrincipalInScope(
  prisma: ScopeReader,
  tenantId: string,
  principalId: string | null | undefined,
  scope?: ActorOrganizationScope,
): Promise<void> {
  const effectiveScope = safeScope(scope);
  if (effectiveScope.tenantWide) return;
  if (!principalId) throw new ForbiddenException('Campus scope is required');
  const profile = await prisma.profiles.findFirst({
    where: { id: principalId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  assertScopeCoversOrganization(
    effectiveScope,
    profile?.organization_id,
    'that campus',
  );
}

export async function listIncidentsInScope(
  prisma: ScopeReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  page: number,
  limit: number,
) {
  const filter = incidentSchoolSql(safeScope(scope));
  const offset = (page - 1) * limit;
  const [data, totals] = await Promise.all([
    prisma.$queryRaw<unknown[]>(Prisma.sql`
      SELECT incident.*
      FROM security_incidents incident
      WHERE incident.tenant_id = ${tenantId}::uuid
      ${filter}
      ORDER BY incident.occurred_at DESC, incident.id DESC
      OFFSET ${offset} LIMIT ${limit}
    `),
    prisma.$queryRaw<Array<{ total: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM security_incidents incident
      WHERE incident.tenant_id = ${tenantId}::uuid
      ${filter}
    `),
  ]);
  return {
    data,
    meta: { total: Number(totals[0]?.total ?? 0), page, limit },
  };
}

export async function listRecentIncidentsInScope(
  prisma: ScopeReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  limit: number,
) {
  const filter = principalScopeSql(safeScope(scope), 'reporter');
  return prisma.$queryRaw<unknown[]>(Prisma.sql`
    SELECT incident.*
    FROM security_incidents incident
    LEFT JOIN profiles reporter
      ON reporter.id = incident.reported_by
     AND reporter.tenant_id = incident.tenant_id
    WHERE incident.tenant_id = ${tenantId}::uuid
    ${filter}
    ORDER BY incident.created_at DESC, incident.id DESC
    LIMIT ${limit}
  `);
}

export async function countActiveIncidentsInScope(
  prisma: ScopeReader,
  tenantId: string,
  scope?: ActorOrganizationScope,
): Promise<number> {
  const filter = principalScopeSql(safeScope(scope), 'reporter');
  const rows = await prisma.$queryRaw<Array<{ total: bigint | number }>>(
    Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM security_incidents incident
      LEFT JOIN profiles reporter
        ON reporter.id = incident.reported_by
       AND reporter.tenant_id = incident.tenant_id
      WHERE incident.tenant_id = ${tenantId}::uuid
        AND incident.status NOT IN ('resolved', 'closed')
      ${filter}
    `,
  );
  return Number(rows[0]?.total ?? 0);
}

export async function listRoundsInScope(
  prisma: ScopeReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  page: number,
  limit: number,
) {
  const filter = principalScopeSql(safeScope(scope), 'officer');
  const offset = (page - 1) * limit;
  const [data, totals] = await Promise.all([
    prisma.$queryRaw<unknown[]>(Prisma.sql`
      SELECT round.*
      FROM security_rounds round
      LEFT JOIN profiles officer
        ON officer.id = round.officer_id
       AND officer.tenant_id = round.tenant_id
      WHERE round.tenant_id = ${tenantId}::uuid
      ${filter}
      ORDER BY round.round_time DESC, round.id DESC
      OFFSET ${offset} LIMIT ${limit}
    `),
    prisma.$queryRaw<Array<{ total: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM security_rounds round
      LEFT JOIN profiles officer
        ON officer.id = round.officer_id
       AND officer.tenant_id = round.tenant_id
      WHERE round.tenant_id = ${tenantId}::uuid
      ${filter}
    `),
  ]);
  return {
    data,
    meta: { total: Number(totals[0]?.total ?? 0), page, limit },
  };
}

export async function listTodayRoundsInScope(
  prisma: ScopeReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  start: Date,
  now: Date,
  limit: number,
) {
  const filter = principalScopeSql(safeScope(scope), 'officer');
  const [data, totals] = await Promise.all([
    prisma.$queryRaw<unknown[]>(Prisma.sql`
      SELECT round.*
      FROM security_rounds round
      LEFT JOIN profiles officer
        ON officer.id = round.officer_id
       AND officer.tenant_id = round.tenant_id
      WHERE round.tenant_id = ${tenantId}::uuid
        AND round.round_time >= ${start}
        AND round.round_time <= ${now}
      ${filter}
      ORDER BY round.round_time DESC, round.id DESC
      LIMIT ${limit}
    `),
    prisma.$queryRaw<Array<{ total: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM security_rounds round
      LEFT JOIN profiles officer
        ON officer.id = round.officer_id
       AND officer.tenant_id = round.tenant_id
      WHERE round.tenant_id = ${tenantId}::uuid
        AND round.round_time >= ${start}
        AND round.round_time <= ${now}
      ${filter}
    `),
  ]);
  const total = Number(totals[0]?.total ?? 0);
  return { data, meta: { total, limit, hasMore: total > data.length } };
}
