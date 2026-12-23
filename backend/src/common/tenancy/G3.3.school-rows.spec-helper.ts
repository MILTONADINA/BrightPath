/** INV-TENANCY-099: rows decided inside one school. */
import type { Prisma } from '@prisma/client';
import { AcademicPublicationDraftAssessmentsController } from '../../academic-publication/academic-publication-draft-assessments.controller';
import { AcademicPublicationReadsController } from '../../academic-publication/academic-publication-reads.controller';
import { GradePublishedReadService } from '../../academic-publication/grade-published-read.service';
import { GradeReviewQueueService } from '../../academic-publication/grade-review-queue.service';
import type { AcademicActor } from '../../academic-publication/academic-publication-actor.helper';
import { rolesHolding } from '../../auth/role-grants/first-school-role.catalogue';
import { academicPublicationListACapabilities } from '../../auth/role-grants/role-grant-module-adapters';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import type { RoleCapability } from '../../auth/role-grants/first-school-role.catalogue';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { LOCALE_POLICY_OPERATION_KEY } from '../../locale-policy/locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from '../../locale-policy/locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from '../../locale-policy/locale-policy-capability.service';
import {
  localePolicyOperation,
  type LocalePolicyOperationId,
} from '../../locale-policy/locale-policy-operations.catalogue';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  TIMETABLE_CAPABILITY_KEY,
  TimetableCapabilityGuard,
} from '../../timetable/timetable-capability.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../capabilities/academic-publication.capabilities';
import {
  TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
  TIMETABLE_CAPABILITY_GRANTS_TOKEN,
  type TimetableCapability,
  type TimetableCapabilityGrants,
} from '../capabilities/timetable.capabilities';
import { ErrorCode } from '../errors/error-codes';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  liveSnapshotPrisma,
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  requireHandler,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const ADMIT_A1 = `ADMIT:${LEAF_A1}`;
/** The locale test source holds one grant; reaching this is a broken fixture. */
const LOCALE_GRANT_CEILING = 100;

function metadata<T>(route: CompiledRoute, key: string): T | undefined {
  return reflector.getAllAndOverride<T>(key, [route.handler, route.controller]);
}

function holderOfAny(
  route: CompiledRoute,
  capabilities: readonly RoleCapability[],
): string {
  const role = capabilities
    .flatMap((c) => rolesHolding(c))
    .find((r) => r !== 'platform_operator');
  if (!role) throw new Error(`${route.binding}: no school role holds it`);
  return role;
}

/** The real SchoolCapabilityGuard with the declared list A capability. */
export const proveSchoolCapability: Prover = async (route) => {
  requireGuard(route, SchoolCapabilityGuard);
  const role = holderOfAny(
    route,
    metadata<RoleCapability[]>(route, SCHOOL_CAPABILITY_KEY) ?? [],
  );
  const decide = async (
    w: ReturnType<typeof grantWorld>,
    extra: Extra = {},
  ) => {
    const guard = await fromModule(SchoolCapabilityGuard, w.prisma);
    const req = sessionRequest(route, extra) as ReturnType<
      typeof sessionRequest
    > & { organizationScope?: { organizationIds: string[] } };
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const at = (tenant: string) => {
    const w = grantWorld();
    return { w, id: w.grant(tenant, LEAF_A1, role) };
  };
  const { w, id } = at(TENANT_A);
  const named: Record<string, Extra> = { ...NAMES_SIBLING };
  if (route.binding.includes(':organizationId'))
    named.siblingParam = { params: { organizationId: LEAF_A2 } };
  const actual: Record<string, string> = { positive: await decide(w) };
  for (const [name, extra] of Object.entries(named))
    actual[name] = await decide(w, extra);
  actual.foreignTenant = await decide(at(TENANT_B).w);
  actual.suppliedTenant = await decide(w, {
    headers: { 'x-tenant-id': TENANT_B },
  });
  actual.impersonated = await decide(w, IMPERSONATED);
  actual.beforeRevocation = await decide(w);
  w.revoke(TENANT_A, id);
  actual.afterRevocation = await decide(w);
  return {
    actual,
    expected: {
      positive: ADMIT_A1,
      ...same(Object.keys(named), '404'),
      foreignTenant: '403',
      suppliedTenant: '403',
      impersonated: '403',
      beforeRevocation: ADMIT_A1,
      afterRevocation: '403',
    },
  };
};

/**
 * The real LocalePolicyCapabilityGuard. Its production source grants nothing
 * (OWNER-GRANT-001), so the positive path binds a test source to that port.
 * The guard reads `sub` only, so under impersonation it decides for the
 * impersonated subject: the measured answer, pinned here.
 */
export const proveLocalePolicy: Prover = async (route) => {
  requireGuard(route, LocalePolicyCapabilityGuard);
  const operation = metadata<LocalePolicyOperationId>(
    route,
    LOCALE_POLICY_OPERATION_KEY,
  );
  if (!operation) throw new Error(`${route.binding}: no locale operation`);
  const capability = localePolicyOperation(operation).capability;
  const rows: Record<string, unknown>[] = [];
  const grants = table(rows, []);
  const testSource = {
    organizationsWith: async (
      tenantId: string,
      actorId: string,
      wanted: string,
    ) => {
      const held = await grants.findMany({
        where: {
          tenant_id: tenantId,
          principal_id: actorId,
          capability: wanted,
          status: 'ACTIVE',
        },
        take: LOCALE_GRANT_CEILING,
      });
      // A full page may be a partial answer, which would make the proof lie.
      if (held.length >= LOCALE_GRANT_CEILING)
        throw new Error(`${route.binding}: test grant ceiling reached`);
      return held.map((r) => String(r.organization_id));
    },
  };
  const decide = async (extra: Extra = {}, production = false) => {
    // The real source reads the grant store; here it holds no grant.
    const empty = { access_grants: { findMany: () => Promise.resolve([]) } };
    const guard = await fromModule(LocalePolicyCapabilityGuard, empty, [
      production
        ? LocalePolicyCapabilityService
        : { provide: LocalePolicyCapabilityService, useValue: testSource },
    ]);
    const req = sessionRequest(route, extra) as ReturnType<
      typeof sessionRequest
    > & { organizationScope?: { organizationIds: string[] } };
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const grant = (tenant_id: string) => ({
    tenant_id,
    principal_id: PRINCIPAL_A1,
    organization_id: LEAF_A1,
    capability,
    status: 'ACTIVE',
  });
  rows.push(grant(TENANT_B));
  const foreignTenant = await decide();
  rows.splice(0, rows.length, grant(TENANT_A));
  const actual: Record<string, string> = {
    productionSource: await decide({}, true),
    positive: await decide(),
    foreignTenant,
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(extra);
  actual.impersonated = await decide(IMPERSONATED);
  actual.beforeRevocation = await decide();
  rows[0].status = 'REVOKED';
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      productionSource: '403',
      positive: ADMIT_A1,
      foreignTenant: '403',
      ...same(Object.keys(NAMES_SIBLING), ADMIT_A1),
      // feature-24 LG-4: a school grant is the real person's, never borrowed.
      impersonated: '403',
      beforeRevocation: ADMIT_A1,
      afterRevocation: '403',
    },
  };
};

/**
 * The real RolesGuard (school scope from live user_roles rows) followed by the
 * real TimetableCapabilityGuard. The shipped grant table is empty
 * (OWNER-GRANT-001); the positive path grants exactly the declared capability.
 * Both guards read `sub` only, so impersonation decides as the target.
 */
export const proveTimetable: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireGuard(route, TimetableCapabilityGuard);
  const capability = metadata<TimetableCapability>(
    route,
    TIMETABLE_CAPABILITY_KEY,
  );
  const role = metadata<string[]>(route, ROLES_KEY)?.[0];
  if (!capability || !role) throw new Error(`${route.binding}: undeclared`);
  const rows: Record<string, unknown>[] = [];
  const prisma = liveSnapshotPrisma(TENANT_A, {
    user_roles: table(rows, []),
    organizations: grantWorld().prisma.organizations,
    schools: table([], []),
  });
  const granting: TimetableCapabilityGrants = {
    ...TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
    [capability]: [role],
  };
  const decide = async (
    extra: Extra = {},
    grants: TimetableCapabilityGrants = granting,
  ) => {
    const roles = await fromModule(RolesGuard, prisma);
    const guard = await fromModule(TimetableCapabilityGuard, prisma, [
      { provide: TIMETABLE_CAPABILITY_GRANTS_TOKEN, useValue: grants },
    ]);
    const req = sessionRequest(route, extra) as ReturnType<
      typeof sessionRequest
    > & { organizationScope?: { organizationIds: string[] } };
    const context = routeContext(route, req);
    return outcome(
      async () =>
        (await roles.canActivate(context)) && guard.canActivate(context),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const row = (tenant_id: string) => ({
    user_id: PRINCIPAL_A1,
    tenant_id,
    role,
    organization_id: LEAF_A1,
  });
  rows.push(row(TENANT_B));
  const foreignTenant = await decide();
  rows.splice(0, rows.length, row(TENANT_A));
  const actual: Record<string, string> = {
    productionGrants: await decide({}, TIMETABLE_CAPABILITY_GRANTS_DENY_ALL),
    positive: await decide(),
    foreignTenant,
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(extra);
  actual.impersonated = await decide(IMPERSONATED);
  actual.beforeRevocation = await decide();
  rows.splice(0, rows.length);
  actual.afterRevocation = await decide();
  // RolesGuard's refusal is a plain 403 body, not a DomainException.
  const notPermitted = '403';
  return {
    actual,
    expected: {
      productionGrants: `403 ${ErrorCode.TIMETABLE_CAPABILITY_DENIED}`,
      positive: ADMIT_A1,
      foreignTenant: notPermitted,
      ...same(Object.keys(NAMES_SIBLING), '404'),
      impersonated: ADMIT_A1,
      beforeRevocation: ADMIT_A1,
      afterRevocation: notPermitted,
    },
  };
};

/**
 * The awaiting-publication read (FR-020) holds its school predicate in the
 * handler's own queries. The assessment answers only when both predicates are
 * present, and the reported scope is what the version query actually binds.
 */
function awaitingReads(seen: (scope: string) => void) {
  const inScope = (where: { tenant_id?: string; organization_id?: string }) =>
    where.tenant_id === TENANT_A && where.organization_id === LEAF_A1;
  return {
    assessment_definitions: { findFirst: () => Promise.resolve(null) },
    assessments: {
      findFirst: ({ where }: { where: Record<string, string> }) =>
        Promise.resolve(
          inScope(where)
            ? {
                id: 'assessment-1',
                class_section_id: 'class-1',
                subject_id: 'subject-1',
              }
            : null,
        ),
    },
    $queryRaw: (sql: Prisma.Sql) => {
      const bound = (column: string) =>
        String(
          sql.values[
            sql.strings.findIndex((s) => s.trimEnd().endsWith(`${column} =`))
          ],
        );
      seen(`ADMIT:${bound('tenant_id')}:${bound('organization_id')}`);
      return Promise.resolve([]);
    },
  };
}

/**
 * The drafter's own assessment list (FR-022). The reported scope is what the
 * assessment query binds, and only when the assignment lookup was also scoped
 * to that school.
 */
export const proveDrafterRead: Prover = async (route) => {
  requireHandler(
    route,
    AcademicPublicationDraftAssessmentsController,
    'listDraftAssessments',
  );
  const role = holderOfAny(route, [
    ...academicPublicationListACapabilities(OPS.GRADE_DRAFT_ASSESSMENTS_READ),
  ]);
  const decide = async (
    tenant: string,
    profileSchool: string | null,
    extra: Extra = {},
    revoked = false,
  ) => {
    const w = grantWorld();
    const id = w.grant(tenant, LEAF_A1, role);
    if (revoked) w.revoke(tenant, id);
    let assignedSchools = 'NOT_QUERIED';
    let bound = 'NOT_QUERIED';
    const prisma = {
      ...w.prisma,
      profiles: table(
        [
          {
            id: PRINCIPAL_A1,
            tenant_id: TENANT_A,
            organization_id: profileSchool,
            school_id: null,
          },
        ],
        [],
      ),
      staff: { findFirst: () => Promise.resolve(null) },
      tenants: { findUnique: () => Promise.resolve({ timezone: 'UTC' }) },
      class_subjects: {
        findMany: ({ where }: { where: { class_sections: unknown } }) => {
          assignedSchools = JSON.stringify(where.class_sections);
          return Promise.resolve([
            {
              class_section_id: 'section-1',
              subject_id: 'subject-1',
              class_sections: {
                id: 'section-1',
                classes: { organization_id: LEAF_A1 },
              },
              subjects: { id: 'subject-1', name: 'Maths' },
            },
          ]);
        },
      },
      assessments: {
        findMany: ({ where }: { where: Record<string, string> }) => {
          bound = assignedSchools.includes(`["${where.organization_id}"]`)
            ? `ADMIT:${where.tenant_id}:${where.organization_id}`
            : 'UNSCOPED';
          return Promise.resolve([]);
        },
      },
      assessment_definitions: {
        findMany: ({ where }: { where: Record<string, string> }) => {
          if (where.organization_id !== LEAF_A1) bound = 'UNSCOPED';
          return Promise.resolve([]);
        },
      },
    };
    const controller = await fromModule(
      AcademicPublicationDraftAssessmentsController,
      prisma,
      [],
    );
    const req = sessionRequest(route, extra);
    return outcome(
      () => controller.listDraftAssessments(req as never, {}),
      () => bound,
    );
  };
  const admit = `ADMIT:${TENANT_A}:${LEAF_A1}`;
  const actual: Record<string, string> = {
    positive: await decide(TENANT_A, null),
    siblingProfile: await decide(TENANT_A, LEAF_A2),
    foreignTenant: await decide(TENANT_B, null),
    impersonated: await decide(TENANT_A, null, IMPERSONATED),
    revoked: await decide(TENANT_A, null, {}, true),
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(TENANT_A, null, extra);
  const refused = `403 ${ErrorCode.ACADEMIC_CAPABILITY_NOT_GRANTED}`;
  return {
    actual,
    expected: {
      positive: admit,
      siblingProfile: '403',
      foreignTenant: refused,
      impersonated: '403',
      revoked: refused,
      ...same(Object.keys(NAMES_SIBLING), admit),
    },
  };
};

/** The in-handler academic admission of the staff grade reads. */
export const proveAcademicRead: Prover = async (route) => {
  requireHandler(
    route,
    AcademicPublicationReadsController,
    'listPublished',
    'history',
    'listAwaitingPublication',
  );
  const handler = route.handler.name;
  const history = handler === 'history';
  const awaiting = handler === 'listAwaitingPublication';
  const role = holderOfAny(route, [
    ...academicPublicationListACapabilities(
      history
        ? OPS.GRADE_HISTORY_READ
        : awaiting
          ? OPS.GRADE_AWAITING_PUBLICATION_READ
          : OPS.GRADE_PUBLISHED_READ,
    ),
  ]);
  const world = (tenant: string, profileSchool: string | null) => {
    const w = grantWorld();
    const id = w.grant(tenant, LEAF_A1, role);
    const prisma = {
      ...w.prisma,
      profiles: table(
        [
          {
            id: PRINCIPAL_A1,
            tenant_id: TENANT_A,
            organization_id: profileSchool,
            school_id: null,
          },
        ],
        [],
      ),
    };
    return { w, id, prisma };
  };
  const decide = async (prisma: object, extra: Extra = {}) => {
    let actor: AcademicActor | undefined;
    let bound = 'NOT_QUERIED';
    const record = (a: AcademicActor) => Promise.resolve((actor = a));
    const controller = await fromModule(
      AcademicPublicationReadsController,
      awaiting ? { ...prisma, ...awaitingReads((s) => (bound = s)) } : prisma,
      [
        {
          provide: GradePublishedReadService,
          useValue: { listPublished: record, history: record },
        },
        { provide: GradeReviewQueueService, useValue: {} },
      ],
    );
    const req = sessionRequest(route, extra);
    const query = { assessment_id: 'assessment-1' };
    return outcome(
      () => {
        if (history)
          return controller.history(req as never, 'learner-1', query);
        return awaiting
          ? controller.listAwaitingPublication(req as never, query)
          : controller.listPublished(req as never, query);
      },
      () =>
        awaiting ? bound : `ADMIT:${actor?.tenantId}:${actor?.organizationId}`,
    );
  };
  const live = world(TENANT_A, null);
  const admit = `ADMIT:${TENANT_A}:${LEAF_A1}`;
  const actual: Record<string, string> = {
    positive: await decide(live.prisma),
    siblingProfile: await decide(world(TENANT_A, LEAF_A2).prisma),
    foreignTenant: await decide(world(TENANT_B, null).prisma),
    impersonated: await decide(live.prisma, IMPERSONATED),
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(live.prisma, extra);
  actual.beforeRevocation = await decide(live.prisma);
  live.w.revoke(TENANT_A, live.id);
  actual.afterRevocation = await decide(live.prisma);
  const refused = `403 ${ErrorCode.ACADEMIC_CAPABILITY_NOT_GRANTED}`;
  return {
    actual,
    expected: {
      positive: admit,
      siblingProfile: '403',
      foreignTenant: refused,
      impersonated: '403',
      ...same(Object.keys(NAMES_SIBLING), admit),
      beforeRevocation: admit,
      afterRevocation: refused,
    },
  };
};
