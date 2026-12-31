/**
 * Feature 30 FR-095 to FR-097: who may read the named grant screen, and the
 * three pages it reads. Backend Prisma bypasses RLS, so every query carries the
 * tenant and the school. A cursor is bound to tenant, school, list and filter
 * and is never handed to Prisma as a row cursor.
 */
import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readingTime } from '../approver-grants/approver-nominations-read.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { SCHOOL_ROLES } from '../auth/role-grants/first-school-role.catalogue';
import { assertLeafSchool } from '../auth/role-grants/role-grant-rules.helper';
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import {
  SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITY_PAIRS,
} from '../auth/role-grants/school-capability.catalogue';
import { SCHOOL_CAPABILITY_LABELS } from '../auth/role-grants/school-capability.labels';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  CapabilityCataloguePageDto,
  CapabilityGranteePageDto,
  CapabilityGranteesQueryDto,
  CapabilityListQueryDto,
  NamedCapabilityGrantPageDto,
  NamedCapabilityGrantsQueryDto,
} from './dto/school-capability-reads.dto';

export interface ReadScope {
  tenantId: string;
  organizationId: string;
}

const BASE = 'GET /access/schools/:organizationId/capabilities';

/** FR-082's person, without the step-up a read does not need. */
export async function assertCapabilityReader(
  prisma: PrismaService,
  actor: PrincipalActor,
  organizationId: string,
): Promise<Date> {
  const at = await readingTime(prisma);
  await assertLeafSchool(prisma, actor.tenantId, organizationId);
  const admins = await liveSchoolRoleGrants(prisma, {
    tenantId: actor.tenantId,
    organizationId,
    principalId: actor.principalId,
    roles: ['school_administrator'],
    now: at,
  });
  if (
    actor.impersonated ||
    admins.length === 0 ||
    !(await isStaffMemberOfSchool(
      actor.tenantId,
      organizationId,
      actor.principalId,
      at,
      prisma,
    ))
  ) {
    new Logger('SchoolCapabilityGrants').warn('capability list denied');
    throw new ForbiddenException({ code: 'CAPABILITY_GRANT_ISSUER_REQUIRED' });
  }
  return at;
}

function binding(
  list: string,
  scope: ReadScope,
  filter: Record<string, unknown>,
): ListCursorBinding & { keyKind: 'id' } {
  return {
    endpoint: `${BASE}/${list}`,
    keyKind: 'id',
    filter,
    tenantId: scope.tenantId,
    schoolIds: [scope.organizationId],
  };
}

/** `limit + 1` rows in key order become one page and its next cursor. */
function pageOf<T extends { id: string }>(
  rows: T[],
  limit: number,
  bound: ListCursorBinding,
): { rows: T[]; next_cursor: string | null } {
  const page = rows.slice(0, limit);
  return {
    rows: page,
    next_cursor:
      rows.length > limit
        ? encodeListCursor(page[page.length - 1].id, bound)
        : null,
  };
}

function forbiddenBeside(capability: string): string[] {
  return SCHOOL_CAPABILITY_PAIRS.flatMap(([first, second]) =>
    first === capability ? [second] : second === capability ? [first] : [],
  ).sort();
}

export function capabilityCataloguePage(
  scope: ReadScope,
  query: CapabilityListQueryDto,
): CapabilityCataloguePageDto {
  const bound = binding('catalogue', scope, {});
  const after = decodeListCursorId(query.cursor, bound) ?? '';
  const limit = query.limit ?? 100;
  const ids = Object.keys(SCHOOL_CAPABILITIES)
    .sort()
    .filter((id) => id > after)
    .slice(0, limit + 1);
  const page = pageOf(
    ids.map((id) => ({ id })),
    limit,
    bound,
  );
  return {
    pagination: 'LIVE_KEYSET',
    items: page.rows.map(({ id }) => ({
      capability: id,
      // A catalogued id without words still shows; the labels test fails first.
      label: SCHOOL_CAPABILITY_LABELS[id]?.label ?? id,
      group: SCHOOL_CAPABILITY_LABELS[id]?.group ?? 'Other',
      second_factor: SCHOOL_CAPABILITIES[id].mfa,
      forbidden_beside: forbiddenBeside(id),
    })),
    next_cursor: page.next_cursor,
  };
}

export async function namedCapabilityGrantPage(
  prisma: PrismaService,
  scope: ReadScope,
  query: NamedCapabilityGrantsQueryDto,
  at: Date,
): Promise<NamedCapabilityGrantPageDto> {
  const bound = binding('grants', scope, { person_id: query.person_id });
  const after = decodeListCursorId(query.cursor, bound);
  const limit = query.limit ?? 100;
  const found = await prisma.access_grants.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      scope_kind: 'SCHOOL',
      role: null,
      delegable: false,
      operations: { hasSome: Object.keys(SCHOOL_CAPABILITIES) },
      ...(query.person_id ? { principal_id: query.person_id } : {}),
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = pageOf(found, limit, bound);
  // A named grant names exactly one capability (FR-081).
  const rows = page.rows.filter((row) => row.operations.length === 1);
  const facts = rows.length
    ? await prisma.access_grant_revocations.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          grant_id: { in: rows.map((row) => row.id) },
        },
        select: { grant_id: true, revoked_at: true, reason: true },
        take: rows.length,
      })
    : [];
  const ended = new Map(facts.map((fact) => [fact.grant_id, fact]));
  const people = [
    ...new Set(rows.flatMap((row) => [row.principal_id, row.granted_by])),
  ];
  const profiles = people.length
    ? await prisma.profiles.findMany({
        where: { tenant_id: scope.tenantId, id: { in: people } },
        select: { id: true, full_name: true },
        take: people.length,
      })
    : [];
  const names = new Map(profiles.map((row) => [row.id, row.full_name]));
  return {
    pagination: 'LIVE_KEYSET',
    items: rows.map((row) => {
      const fact = ended.get(row.id);
      return {
        id: row.id,
        capability: row.operations[0],
        person_id: row.principal_id,
        person_name: names.get(row.principal_id) ?? null,
        granted_by: row.granted_by,
        granted_by_name: names.get(row.granted_by) ?? null,
        effective_from: row.effective_from,
        effective_to: row.effective_to,
        state:
          fact || row.status !== 'ACTIVE'
            ? 'WITHDRAWN'
            : row.effective_to && row.effective_to <= at
              ? 'ENDED'
              : row.effective_from > at
                ? 'SCHEDULED'
                : 'ACTIVE',
        withdrawn_at: fact?.revoked_at ?? null,
        withdrawal_reason: fact?.reason ?? null,
      };
    }),
    next_cursor: page.next_cursor,
  };
}

/** `%` and `_` typed by a person are letters, not patterns. */
const literal = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/**
 * FR-097: the people FR-083 allows. The staff rule is the holding reader's
 * (a live staff role grant at this school, a live profile), asked in one query
 * so that a school of any size pages completely.
 */
export async function capabilityGranteePage(
  prisma: PrismaService,
  scope: ReadScope,
  actorId: string,
  query: CapabilityGranteesQueryDto,
  at: Date,
): Promise<CapabilityGranteePageDto> {
  const q = query.q?.trim() || undefined;
  const bound = binding('people', scope, { q });
  const after = decodeListCursorId(query.cursor, bound);
  const limit = query.limit ?? 100;
  const found = await prisma.$queryRaw<
    Array<{ id: string; display_name: string | null }>
  >(Prisma.sql`
    SELECT p.id, p.full_name AS display_name
    FROM public.profiles p
    WHERE p.tenant_id = ${scope.tenantId}::uuid
      AND p.archived_at IS NULL
      AND (p.status IS NULL OR p.status = 'active')
      AND p.id <> ${actorId}::uuid
      AND EXISTS (
        SELECT 1 FROM public.access_grants g
        WHERE g.tenant_id = ${scope.tenantId}::uuid
          AND g.organization_id = ${scope.organizationId}::uuid
          AND g.principal_id = p.id
          AND g.scope_kind = 'SCHOOL'
          AND g.role IN (${Prisma.join([...SCHOOL_ROLES])})
          AND g.status = 'ACTIVE'
          AND g.effective_from <= ${at}
          AND (g.effective_to IS NULL OR g.effective_to > ${at})
          AND NOT EXISTS (
            SELECT 1 FROM public.access_grant_revocations r
            WHERE r.tenant_id = g.tenant_id
              AND r.organization_id = g.organization_id
              AND r.grant_id = g.id))
      ${after ? Prisma.sql`AND p.id > ${after}::uuid` : Prisma.empty}
      ${q ? Prisma.sql`AND p.full_name ILIKE ${`%${literal(q)}%`}` : Prisma.empty}
    ORDER BY p.id ASC
    LIMIT ${limit + 1}`);
  const page = pageOf(found, limit, bound);
  return {
    pagination: 'LIVE_KEYSET',
    items: page.rows,
    next_cursor: page.next_cursor,
  };
}
