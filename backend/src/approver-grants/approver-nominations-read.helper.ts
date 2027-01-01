import { PENDING_SCHOOL_ADMISSIONS } from '../auth/role-grants/pending-route-admissions';
import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { assertLeafSchool } from '../auth/role-grants/role-grant-rules.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  APPROVER_FAMILIES,
  APPROVER_OPERATION_PREFIX,
  approverOperation,
} from './approver-families';
import { databaseNow } from './approver-grants-clock.helper';
import { activePerson, schoolMember } from './approver-grants-read.helper';
import type {
  ApproverNominationDto,
  ApproverNominationPageDto,
  ApproverNominationsQueryDto,
  NominationState,
} from './dto/approver-nominations.dto';

type Row = {
  id: string;
  principal_id: string;
  granted_by: string;
  operations: string[];
  effective_from: Date;
  effective_to: Date | null;
  parent_grant_id: string | null;
};
export interface SchoolScope {
  tenantId: string;
  organizationId: string;
}

/** The database time a state is read at; without one nothing is reported. */
export async function readingTime(prisma: PrismaService): Promise<Date> {
  const at = await databaseNow(prisma);
  if (!at) throw new ConflictException({ code: 'APPROVER_CLOCK_UNAVAILABLE' });
  return at;
}

/** The person FR-020 allows, without the step-up a read does not need. */
export async function assertNominationReader(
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
    roles: [PENDING_SCHOOL_ADMISSIONS.named_approver.role],
    now: at,
  });
  if (
    actor.impersonated ||
    admins.length === 0 ||
    !(await activePerson(prisma, actor.tenantId, actor.principalId))
  ) {
    new Logger('ApproverGrants').warn('nomination list denied');
    throw new ForbiddenException({ code: 'APPROVER_ISSUER_REQUIRED' });
  }
  return at;
}

function stateAt(row: Row, withdrawn: boolean, at: Date): NominationState {
  if (withdrawn) return 'WITHDRAWN';
  if (row.effective_to && row.effective_to <= at) return 'ENDED';
  return row.effective_from > at ? 'SCHEDULED' : 'ACTIVE';
}

/**
 * The people who could approve today: the test the approval check itself makes
 * (FR-022), so the list never calls active a person the act refuses.
 */
async function activeMembers(
  prisma: PrismaService,
  scope: SchoolScope,
  personIds: string[],
  at: Date,
): Promise<Set<string>> {
  const members = new Set<string>();
  for (const id of new Set(personIds))
    if (
      (await activePerson(prisma, scope.tenantId, id)) &&
      (await schoolMember(
        prisma,
        scope.tenantId,
        scope.organizationId,
        id,
        at,
      ))
    )
      members.add(id);
  return members;
}

/** Rows as the school sees them; withdrawal is read from the appended facts,
 * since a withdrawn row itself stays ACTIVE and unchanged.
 */
export async function presentNominations(
  prisma: PrismaService,
  scope: SchoolScope,
  rows: readonly Row[],
  at: Date,
): Promise<ApproverNominationDto[]> {
  const revocations = rows.length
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
  const ended = new Map(revocations.map((fact) => [fact.grant_id, fact]));
  // Names come from this tenant's profiles only; a missing one stays null.
  const people = rows.length
    ? await prisma.profiles.findMany({
        where: {
          tenant_id: scope.tenantId,
          id: { in: rows.map((row) => row.principal_id) },
        },
        select: { id: true, full_name: true },
        take: rows.length,
      })
    : [];
  const names = new Map(people.map((row) => [row.id, row.full_name]));
  const states = rows.map((row) => stateAt(row, ended.has(row.id), at));
  const open = (state: NominationState) =>
    state === 'ACTIVE' || state === 'SCHEDULED';
  const members = await activeMembers(
    prisma,
    scope,
    rows.filter((_, i) => open(states[i])).map((row) => row.principal_id),
    at,
  );
  return rows.map((row, i) => {
    const fact = ended.get(row.id);
    return {
      id: row.id,
      family: row.operations[0].slice(APPROVER_OPERATION_PREFIX.length),
      person_id: row.principal_id,
      person_name: names.get(row.principal_id) ?? null,
      named_by: row.granted_by,
      effective_from: row.effective_from,
      effective_to: row.effective_to,
      state:
        open(states[i]) && !members.has(row.principal_id)
          ? 'NOT_ACTIVE'
          : states[i],
      withdrawn_at: fact?.revoked_at ?? null,
      withdrawal_reason: fact?.reason ?? null,
      supersedes_id: row.parent_grant_id,
    };
  });
}

/** One keyset page of one school's nominations, ended ones included. */
export async function nominationPage(
  prisma: PrismaService,
  scope: SchoolScope,
  query: ApproverNominationsQueryDto,
  at: Date,
): Promise<ApproverNominationPageDto> {
  const limit = query.limit ?? 25;
  const rows = await prisma.access_grants.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      scope_kind: 'SCHOOL',
      role: null,
      delegable: false,
      operations: query.family
        ? { equals: [approverOperation(query.family)] }
        : { hasSome: APPROVER_FAMILIES.map(approverOperation) },
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  return {
    pagination: 'LIVE_KEYSET',
    families: [...APPROVER_FAMILIES],
    items: await presentNominations(prisma, scope, page, at),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}
